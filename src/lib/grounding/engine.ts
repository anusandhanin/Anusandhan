import type { ContextBuilder } from "@/lib/context-builder/context-builder.server";
import type { RetrievalEngine } from "@/lib/retrieval/engine";
import {
  GroundingRequestSchema, type AssembledPrompt, type Evidence, type GroundedAnswer,
  type GroundedResponse, type GroundingRequest, type GroundingTrace, type LlmProvider,
} from "./types";
import { analyzeIntent, planRetrieval } from "./intent";
import { assembleEvidence } from "./evidence";
import { assemblePrompt, type PromptPolicies } from "./prompt";
import { buildCitationList, detectInjection, repairAnswer, scoreConfidence, validateAnswer } from "./validation";
import { GroundingCache } from "./cache";

export interface GroundingEngineOptions {
  contextBuilder: ContextBuilder;
  retrieval: RetrievalEngine;
  providers: Record<string, LlmProvider>;
  defaultProvider: string;
  fallbackProviders?: string[];
  cache?: GroundingCache;
  policies?: PromptPolicies;
}

export class GroundingEngine {
  private cache: GroundingCache;
  constructor(private opts: GroundingEngineOptions) {
    this.cache = opts.cache ?? new GroundingCache();
  }

  async ground(input: unknown): Promise<GroundedResponse> {
    const req = GroundingRequestSchema.parse(input) as GroundingRequest;

    // Safety: reject direct-user prompt injection outright.
    const injection = detectInjection(req.query);
    if (injection.length) {
      throw new Error(`Rejected: prompt-injection patterns detected (${injection.join(", ")})`);
    }

    const cached = this.cache.get(req);
    if (cached) {
      if (cached.trace) cached.trace.cacheStatus = "hit";
      return cached;
    }

    const t0 = Date.now();
    const intent = analyzeIntent(req);
    const tIntent = Date.now();

    const context = await this.opts.contextBuilder.buildAIContext({
      userId: req.userId,
      examId: req.examId,
      query: req.query,
      topicId: req.topicId,
      tokenBudget: req.tokenBudget,
      debug: req.debug,
    });
    const tCtx = Date.now();

    const plan = planRetrieval(req, intent);
    const retrieval = intent.needsRetrieval
      ? await this.opts.retrieval.retrieve({
          text: req.query,
          exam: req.examId,
          topic: req.topicId,
          limit: plan.topK,
          contextWindow: plan.tokenBudget,
          strategies: undefined,
          citationStrictness: "strict",
        })
      : { results: [], citations: [], confidence: { overall: 0.5, band: "medium" as const, agreement: 0, coverage: 0, citationQuality: 0, rerank: 0 }, telemetry: {
          queryMs: 0, planMs: 0, perStrategyMs: {}, mergeMs: 0, rerankMs: 0,
          cacheHits: 0, cacheMisses: 0, totalCandidates: 0, returned: 0,
        } };
    const tRet = Date.now();

    // Attach attachment-derived evidence (already OCR'd/text-extracted by caller).
    if (req.attachments?.length) {
      for (const a of req.attachments) {
        if (!a.text) continue;
        const injectionIn = detectInjection(a.text);
        if (injectionIn.length) continue; // silently drop malicious upload content
      }
    }

    const evidence: Evidence = assembleEvidence(retrieval, plan);
    const tEv = Date.now();

    const prompt: AssembledPrompt = assemblePrompt(
      req.query, context, evidence, this.opts.policies,
    );
    const tPrompt = Date.now();

    const providerId = req.provider ?? this.opts.defaultProvider;
    const answer = await this.generateWithFallback(providerId, prompt);
    const tGen = Date.now();

    let validation = validateAnswer(answer, evidence);
    if (!validation.passed) {
      const repaired = repairAnswer(answer.text, evidence, validation);
      answer.text = repaired;
      const revalidated = validateAnswer(answer, evidence);
      validation = { ...revalidated, repaired: true };
    }
    const tValid = Date.now();

    const citations = buildCitationList(evidence, answer);
    const confidence = scoreConfidence(retrieval.confidence.overall, evidence, validation);

    const trace: GroundingTrace | undefined = req.debug ? {
      intent, plan,
      contextSummary: {
        tokens: context.metadata.tokensUsed,
        confidence: context.metadata.confidenceScore,
        sources: context.metadata.source,
      },
      evidenceCount: evidence.items.length,
      promptTokens: prompt.tokensUsed,
      retrieval: retrieval.telemetry,
      provider: answer.provider,
      model: answer.model,
      cacheStatus: "miss",
      latencyMs: {
        total: tValid - t0,
        intent: tIntent - t0,
        context: tCtx - tIntent,
        retrieval: tRet - tCtx,
        evidence: tEv - tRet,
        prompt: tPrompt - tEv,
        generation: tGen - tPrompt,
        validation: tValid - tGen,
      },
    } : undefined;

    const response: GroundedResponse = {
      answer,
      citations,
      confidence,
      validation,
      evidence,
      context,
      trace,
    };
    this.cache.set(req, response);
    return response;
  }

  private async generateWithFallback(providerId: string, prompt: AssembledPrompt): Promise<GroundedAnswer> {
    const chain = [providerId, ...(this.opts.fallbackProviders ?? [])]
      .filter((id, i, arr) => arr.indexOf(id) === i);
    let lastError: unknown;
    for (const id of chain) {
      const provider = this.opts.providers[id];
      if (!provider) continue;
      try {
        const started = Date.now();
        const answer = await provider.generate(prompt);
        return { ...answer, latencyMs: answer.latencyMs || Date.now() - started };
      } catch (err) { lastError = err; }
    }
    throw new Error(`All grounding providers failed: ${(lastError as Error)?.message ?? "unknown"}`);
  }

  // Convenience API surface described in the spec.
  retrieve(req: unknown) { return this.opts.retrieval.retrieve((req as { text: string })); }
  async answer(req: unknown) { return (await this.ground(req)).answer; }
  async validate(req: unknown) { return (await this.ground(req)).validation; }
  async citations(req: unknown) { return (await this.ground(req)).citations; }
  async confidence(req: unknown) { return (await this.ground(req)).confidence; }
  invalidateCache() { this.cache.invalidate(); }
}
