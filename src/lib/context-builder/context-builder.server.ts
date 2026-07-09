import type {
  AIContext, AIContextInput, ContextProviders, ExamContext, LearningContext,
  MemoryContext, UserContext,
} from "./context.types";
import { classifyIntent, knowledgeFromResults, prioritizeResults, splitRetrievalByKind } from "./context-prioritizer";
import { compressContext } from "./context-compressor";
import { ContextCache } from "./context-cache";

export interface ContextBuilderOptions {
  providers: ContextProviders;
  cache?: ContextCache;
  defaultTokenBudget?: number;
  version?: string;
}

export class ContextBuilder {
  private providers: ContextProviders;
  private cache: ContextCache;
  private defaultBudget: number;
  private version: string;

  constructor(opts: ContextBuilderOptions) {
    this.providers = opts.providers;
    this.cache = opts.cache ?? new ContextCache();
    this.defaultBudget = opts.defaultTokenBudget ?? 8000;
    this.version = opts.version ?? "context-builder-1.0.0";
  }

  async buildAIContext(input: AIContextInput): Promise<AIContext> {
    const budget = input.tokenBudget ?? this.defaultBudget;
    const cacheKey = `${input.userId}|${input.examId}|${input.topicId ?? ""}|${input.query}|${budget}`;
    const cached = this.cache.getContext(cacheKey);
    if (cached) return cached;

    const started = Date.now();
    const intent = classifyIntent(input.query);

    const fetched: Record<string, number> = {};
    const [user, exam, learning, memory, retrieval] = await Promise.all([
      this.timed(fetched, "user", () => this.fetchUser(input.userId, input.examId)),
      this.timed(fetched, "exam", () => this.fetchExam(input.examId)),
      this.timed(fetched, "learning", () => this.providers.getLearningContext(input.userId, input.examId, input.topicId)),
      this.timed(fetched, "memory", () => this.providers.getMemoryContext(input.userId, input.query)),
      this.timed(fetched, "retrieval", () => this.providers.getRetrieval(input.query, input.examId, input.topicId)),
    ]);

    const prioritized = prioritizeResults(retrieval.results, user, exam, memory);
    const retrievalSlice = splitRetrievalByKind(prioritized, retrieval.citations);
    const knowledge = this.providers.getKnowledgeFromEntities
      ? this.providers.getKnowledgeFromEntities(prioritized.map((r) => r.entity))
      : knowledgeFromResults(prioritized);

    // Adaptive: beginner + numerical → widen knowledge; low confidence → shrink retrieval slice
    const partial: AIContext = {
      query: input.query,
      intent,
      user,
      exam,
      knowledge,
      retrieval: retrievalSlice,
      learning,
      memory,
      metadata: {
        timestamp: started,
        version: this.version,
        source: ["KG", "RAG", "Memory"],
        confidenceScore: 0,
        tokenBudget: budget,
        tokensUsed: 0,
      },
    };

    const compressed = compressContext(partial);
    const confidenceScore = Math.max(
      0, Math.min(1,
        retrieval.confidence.overall * 0.5 +
        knowledgeCoverage(compressed.knowledge) * 0.3 +
        userAlignment(user, exam) * 0.2,
      ),
    );

    const ctx: AIContext = {
      ...partial,
      knowledge: compressed.knowledge,
      retrieval: compressed.retrieval,
      metadata: {
        ...partial.metadata,
        tokensUsed: compressed.tokensUsed,
        confidenceScore,
        debug: input.debug
          ? {
              fetched,
              droppedForBudget: compressed.dropped,
              compressionRatio: compressed.tokensUsed / Math.max(1, budget),
              prioritization: prioritized.slice(0, 10).map((r) => `${r.entity.type}:${r.entity.title}`),
            }
          : undefined,
      },
    };

    this.cache.setContext(cacheKey, ctx);
    return ctx;
  }

  invalidate() { this.cache.invalidate(); }

  private async fetchUser(userId: string, examId: string): Promise<UserContext> {
    const cached = this.cache.getUser<UserContext>(userId, examId);
    if (cached) return cached;
    const value = await this.providers.getUserContext(userId, examId);
    this.cache.setUser(userId, examId, value);
    return value;
  }

  private async fetchExam(examId: string): Promise<ExamContext> {
    const cached = this.cache.getExam<ExamContext>(examId);
    if (cached) return cached;
    const value = await this.providers.getExamContext(examId);
    this.cache.setExam(examId, value);
    return value;
  }

  private async timed<T>(record: Record<string, number>, key: string, fn: () => Promise<T>): Promise<T> {
    const t = Date.now();
    try { return await fn(); } finally { record[key] = Date.now() - t; }
  }
}

function knowledgeCoverage(k: AIContext["knowledge"]): number {
  const total = k.concepts.length + k.formulas.length + k.definitions.length;
  return Math.min(1, total / 12);
}

function userAlignment(user: UserContext, exam: ExamContext): number {
  if (!user.weakTopics.length || !exam.highWeightageTopics.length) return 0.5;
  const weak = new Set(user.weakTopics.map((t) => t.toLowerCase()));
  const overlap = exam.highWeightageTopics.filter((t) => weak.has(t.toLowerCase())).length;
  return Math.min(1, overlap / Math.max(1, user.weakTopics.length));
}

/** Convenience façade matching the spec's `buildAIContext` function signature. */
export async function buildAIContext(builder: ContextBuilder, input: AIContextInput): Promise<AIContext> {
  return builder.buildAIContext(input);
}

// Recommended: import this file from server-only entry points (server functions,
// server routes). It has no server-only side effects, but user/memory providers
// typically do.
export type { LearningContext, MemoryContext, UserContext, ExamContext };
