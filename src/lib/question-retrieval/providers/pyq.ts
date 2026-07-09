// Previous-Year Question provider — official + memory-based PYQs.

import { BaseQuestionProvider } from "./base";
import type { ProviderRetrieveRequest } from "./types";
import type { QuestionCandidate, RetrievalRequest } from "../types";

export interface PYQFilter {
  exam_id?: string | null;
  years?: number[];
  shifts?: string[];
  paper_codes?: string[];
  include_memory_based?: boolean;
}

export type PYQSource = (
  request: RetrievalRequest,
  filter: PYQFilter,
) => Promise<QuestionCandidate[]> | QuestionCandidate[];

export interface PYQProviderOptions {
  source: PYQSource;
  priority?: number;
  cache_ttl_ms?: number;
}

export class PYQProvider extends BaseQuestionProvider {
  private source: PYQSource;

  constructor(opts: PYQProviderOptions) {
    super({
      id: "pyq",
      name: "Previous-Year Questions",
      kind: "pyq",
      priority: opts.priority ?? 120,
      cache_ttl_ms: opts.cache_ttl_ms,
      capabilities: { supports_pyq: true, supported_question_types: "*" },
    });
    this.source = opts.source;
  }

  protected async fetchRaw(
    input: ProviderRetrieveRequest,
  ): Promise<QuestionCandidate[]> {
    const filter: PYQFilter = {
      exam_id: input.request.blueprint.exam_id,
      include_memory_based: true,
    };
    const rows = await this.source(input.request, filter);
    return input.limit ? rows.slice(0, input.limit) : rows;
  }

  protected explain(q: QuestionCandidate) {
    const official = q.source === "pyq";
    return {
      confidence: official ? 0.95 : 0.8,
      reason: official
        ? `official PYQ${q.pyq_year ? ` ${q.pyq_year}` : ""}`
        : "memory-based PYQ",
    };
  }
}
