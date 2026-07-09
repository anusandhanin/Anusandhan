import type { EvaluationProvider } from "../provider";
import type {
  ComparisonResult,
  EvaluationRequest,
  EvaluationResponse,
  ProviderHealth,
  ProviderStatistics,
} from "../types";
import { DEFAULT_CAPABILITIES } from "../constants";

/**
 * Noop provider — always approves. Useful in tests, dev, and as a
 * fallback when no real evaluator is configured.
 */
export class NoopEvaluationProvider implements EvaluationProvider {
  readonly name = "noop";
  readonly providerVersion = "1.0";
  readonly capabilities = { ...DEFAULT_CAPABILITIES, supportsRuleChecks: false };

  async initialize() {}
  async shutdown() {}
  async health(): Promise<ProviderHealth> { return { status: "healthy", provider_version: this.providerVersion }; }
  async statistics(): Promise<ProviderStatistics> {
    return {
      latency_ms: 0, cost_usd: 0, throughput_per_min: 0,
      success_rate: 1, failure_rate: 0, average_score: 1,
      approval_rate: 1, retry_rate: 0,
      false_positive_estimate: 0, false_negative_estimate: 0,
      provider_version: this.providerVersion,
    };
  }
  async evaluate(req: EvaluationRequest): Promise<EvaluationResponse> {
    return {
      overallScore: 1, decision: "approved", confidence: 1,
      dimensionScores: [], issues: [], warnings: [], recommendations: [],
      provider: this.name, latency_ms: 0, cost_usd: 0, trace: [],
      correlationId: req.correlationId,
    };
  }
  async evaluateBatch(reqs: EvaluationRequest[]) { return Promise.all(reqs.map((r) => this.evaluate(r))); }
  async validate(_req: EvaluationRequest) { return { ok: true, issues: [] }; }
  async score(_req: EvaluationRequest) { return 1; }
  async compare(a: EvaluationRequest, b: EvaluationRequest): Promise<ComparisonResult> {
    const [ra, rb] = await Promise.all([this.evaluate(a), this.evaluate(b)]);
    return { winner: "tie", a: ra, b: rb };
  }
  async explain(_r: EvaluationResponse) { return "Noop provider approves all artifacts."; }
}
