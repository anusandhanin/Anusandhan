// AI-generated (previously approved) question provider.

import { BaseQuestionProvider } from "./base";
import type { ProviderRetrieveRequest } from "./types";
import type { QuestionCandidate, RetrievalRequest } from "../types";

export interface AIQuestionFilter {
  min_quality_score?: number;
  max_hallucination_score?: number;
  min_explanation_quality?: number;
  editor_approved_only?: boolean;
  generation_models?: string[];
}

export type AIQuestionSource = (
  request: RetrievalRequest,
  filter: AIQuestionFilter,
) => Promise<QuestionCandidate[]> | QuestionCandidate[];

export interface AIProviderOptions {
  source: AIQuestionSource;
  defaultFilter?: AIQuestionFilter;
  priority?: number;
  cache_ttl_ms?: number;
}

export class AIQuestionProvider extends BaseQuestionProvider {
  private source: AIQuestionSource;
  private defaultFilter: AIQuestionFilter;

  constructor(opts: AIProviderOptions) {
    super({
      id: "ai_generated",
      name: "AI-Generated Questions",
      kind: "ai",
      priority: opts.priority ?? 60,
      cache_ttl_ms: opts.cache_ttl_ms,
      capabilities: {
        supports_ai_generated: true,
        supported_question_types: "*",
      },
    });
    this.source = opts.source;
    this.defaultFilter = opts.defaultFilter ?? {
      min_quality_score: 70,
      max_hallucination_score: 0.15,
      min_explanation_quality: 0.6,
      editor_approved_only: true,
    };
  }

  supports(request: RetrievalRequest): boolean {
    if (!super.supports(request)) return false;
    return request.constraints?.allow_ai_generated !== false;
  }

  protected async fetchRaw(
    input: ProviderRetrieveRequest,
  ): Promise<QuestionCandidate[]> {
    const rows = await this.source(input.request, this.defaultFilter);
    const filtered = rows.filter((q) => q.source === "ai_generated");
    return input.limit ? filtered.slice(0, input.limit) : filtered;
  }

  protected explain(q: QuestionCandidate) {
    const quality = (q.quality_score ?? 70) / 100;
    return {
      confidence: Math.min(0.9, 0.4 + quality * 0.5),
      reason: "approved AI-generated question",
    };
  }
}
