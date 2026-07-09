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
 * LLM provider stub. Wire to the Lovable AI Gateway to evaluate subjective
 * dimensions (pedagogy, clarity, hallucination risk). Compiles without an
 * LLM configured; returns a neutral score until wired.
 */
export class LLMEvaluationProvider implements EvaluationProvider {
  readonly name = "llm";
  readonly providerVersion = "0.1-stub";
  readonly capabilities = {
    ...DEFAULT_CAPABILITIES,
    supportsLLMReasoning: true,
    supportsRuleChecks: false,
    supportsStreaming: true,
  };

  async initialize() {}
  async shutdown() {}
  async health(): Promise<ProviderHealth> {
    return { status: "degraded", provider_version: this.providerVersion, message: "LLM provider is a stub; wire to AI gateway." };
  }
  async statistics(): Promise<ProviderStatistics> {
    return {
      latency_ms: 0, cost_usd: 0, throughput_per_min: 0,
      success_rate: 0, failure_rate: 0, average_score: 0,
      approval_rate: 0, retry_rate: 0,
      false_positive_estimate: 0, false_negative_estimate: 0,
      provider_version: this.providerVersion,
    };
  }

  async evaluate(req: EvaluationRequest): Promise<EvaluationResponse> {
    // TODO: call Lovable AI Gateway with a structured Output schema to score
    // pedagogy, clarity, hallucination risk, exam relevance.
    return {
      overallScore: 0.8,
      decision: "approved_with_warnings",
      confidence: 0.5,
      dimensionScores: [
        { dimension: "pedagogical_quality", score: 0.8 },
        { dimension: "hallucination_risk", score: 0.2 },
      ],
      issues: [],
      warnings: [{ code: "LLM_STUB", severity: "warning", message: "LLM evaluator not yet wired" }],
      recommendations: ["Wire LLMEvaluationProvider to the Lovable AI Gateway"],
      provider: this.name,
      latency_ms: 0,
      cost_usd: 0,
      trace: [],
      correlationId: req.correlationId,
    };
  }
  async evaluateBatch(reqs: EvaluationRequest[]) { return Promise.all(reqs.map((r) => this.evaluate(r))); }
  async validate(_req: EvaluationRequest) { return { ok: true, issues: [] }; }
  async score(req: EvaluationRequest) { return (await this.evaluate(req)).overallScore; }
  async compare(a: EvaluationRequest, b: EvaluationRequest): Promise<ComparisonResult> {
    const [ra, rb] = await Promise.all([this.evaluate(a), this.evaluate(b)]);
    return { winner: "tie", a: ra, b: rb };
  }
  async explain() { return "LLM evaluator stub — pending gateway wiring."; }
}
