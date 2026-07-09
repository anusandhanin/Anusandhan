import type {
  ComparisonResult,
  EvaluationRequest,
  EvaluationResponse,
  ProviderCapabilities,
  ProviderHealth,
  ProviderStatistics,
} from "./types";

/**
 * Canonical Evaluation Provider interface. Every evaluator (rule-based,
 * LLM, hybrid, noop, future) implements this identical contract so business
 * logic never depends on how content is evaluated.
 */
export interface EvaluationProvider {
  readonly name: string;
  readonly providerVersion: string;
  readonly capabilities: ProviderCapabilities;

  initialize(): Promise<void>;
  shutdown(): Promise<void>;
  health(): Promise<ProviderHealth>;
  statistics(): Promise<ProviderStatistics>;

  evaluate(req: EvaluationRequest): Promise<EvaluationResponse>;
  evaluateBatch(reqs: EvaluationRequest[]): Promise<EvaluationResponse[]>;

  validate(req: EvaluationRequest): Promise<{ ok: boolean; issues: EvaluationResponse["issues"] }>;
  score(req: EvaluationRequest): Promise<number>;
  compare(a: EvaluationRequest, b: EvaluationRequest): Promise<ComparisonResult>;
  explain(response: EvaluationResponse): Promise<string>;
}
