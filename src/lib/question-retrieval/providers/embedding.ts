// Embedding provider — semantic retrieval adapter stub.
// Interface is stable; implementation is intentionally deferred.

import { BaseQuestionProvider } from "./base";
import type { ProviderRetrieveRequest } from "./types";
import type { QuestionCandidate, RetrievalRequest } from "../types";

export interface EmbeddingMatch {
  question: QuestionCandidate;
  similarity: number; // 0-1
}

export type EmbeddingSearch = (
  request: RetrievalRequest,
  query: { text: string; top_k: number },
) => Promise<EmbeddingMatch[]> | EmbeddingMatch[];

export interface EmbeddingProviderOptions {
  search?: EmbeddingSearch; // when omitted, provider is a no-op stub
  top_k?: number;
  min_similarity?: number;
  priority?: number;
  cache_ttl_ms?: number;
}

export class EmbeddingProvider extends BaseQuestionProvider {
  private search?: EmbeddingSearch;
  private topK: number;
  private minSim: number;
  private lastScores = new Map<string, number>();

  constructor(opts: EmbeddingProviderOptions = {}) {
    super({
      id: "embedding",
      name: "Semantic Embedding Search",
      kind: "semantic",
      priority: opts.priority ?? 30,
      cache_ttl_ms: opts.cache_ttl_ms,
      capabilities: {
        supports_semantic: true,
        supported_question_types: "*",
      },
    });
    this.search = opts.search;
    this.topK = opts.top_k ?? 50;
    this.minSim = opts.min_similarity ?? 0.6;
  }

  supports(request: RetrievalRequest): boolean {
    return !!this.search && super.supports(request);
  }

  protected async fetchRaw(
    input: ProviderRetrieveRequest,
  ): Promise<QuestionCandidate[]> {
    if (!this.search) return [];
    const text = buildQueryText(input.request);
    if (!text) return [];
    const matches = await this.search(input.request, { text, top_k: this.topK });
    this.lastScores.clear();
    const kept: QuestionCandidate[] = [];
    for (const m of matches) {
      if (m.similarity < this.minSim) continue;
      this.lastScores.set(m.question.id, m.similarity);
      kept.push(m.question);
    }
    return input.limit ? kept.slice(0, input.limit) : kept;
  }

  protected explain(q: QuestionCandidate) {
    const sim = this.lastScores.get(q.id) ?? this.minSim;
    return {
      confidence: sim,
      similarity: sim,
      reason: `semantic match (sim ${sim.toFixed(2)})`,
    };
  }
}

function buildQueryText(req: RetrievalRequest): string {
  const parts: string[] = [];
  const bp = req.blueprint as unknown as {
    title?: string;
    description?: string;
    topics?: Array<{ topic?: string }>;
  };
  if (bp.title) parts.push(bp.title);
  if (bp.description) parts.push(bp.description);
  bp.topics?.forEach((t) => t.topic && parts.push(t.topic));
  req.learner?.weak_topics?.forEach((t) => parts.push(t));
  return parts.join(" | ");
}
