// Curated Question Bank provider (in-memory / injectable data source).

import { BaseQuestionProvider } from "./base";
import type { ProviderRetrieveRequest } from "./types";
import type { QuestionCandidate, RetrievalRequest } from "../types";

export type QuestionBankSource = (
  request: RetrievalRequest,
) => Promise<QuestionCandidate[]> | QuestionCandidate[];

export interface QuestionBankProviderOptions {
  source: QuestionBankSource;
  priority?: number;
  cache_ttl_ms?: number;
  supported_exams?: string[] | "*";
}

export class QuestionBankProvider extends BaseQuestionProvider {
  private source: QuestionBankSource;

  constructor(opts: QuestionBankProviderOptions) {
    super({
      id: "question_bank",
      name: "Curated Question Bank",
      kind: "curated",
      priority: opts.priority ?? 100,
      cache_ttl_ms: opts.cache_ttl_ms,
      capabilities: {
        supported_exams: opts.supported_exams ?? "*",
        supported_question_types: "*",
      },
    });
    this.source = opts.source;
  }

  protected async fetchRaw(
    input: ProviderRetrieveRequest,
  ): Promise<QuestionCandidate[]> {
    const all = await this.source(input.request);
    const c = input.request.constraints;
    const approved = all.filter((q) => {
      if (!q.approval_status || q.approval_status === "approved") return true;
      if (q.approval_status === "retired") return false;
      return c?.approval_status?.includes(q.approval_status) ?? false;
    });
    return input.limit ? approved.slice(0, input.limit) : approved;
  }

  protected explain(q: QuestionCandidate) {
    const quality = q.quality_score ?? 70;
    return {
      confidence: Math.min(0.95, 0.6 + quality / 300),
      reason: "curated bank match on blueprint filters",
    };
  }
}
