import type { EvaluationProvider } from "../provider";
import type {
  ComparisonResult,
  DimensionScore,
  EvaluationRequest,
  EvaluationResponse,
  ProviderHealth,
  ProviderStatistics,
} from "../types";
import { DEFAULT_CAPABILITIES } from "../constants";
import { aggregateScore, computeConfidence, decide } from "../pipeline";
import { DEFAULT_THRESHOLDS } from "../constants";

/**
 * Hybrid provider — runs rule-based + LLM evaluators and aggregates.
 */
export class HybridEvaluationProvider implements EvaluationProvider {
  readonly name = "hybrid";
  readonly providerVersion = "1.0";
  readonly capabilities = {
    ...DEFAULT_CAPABILITIES,
    supportsLLMReasoning: true,
    supportsRuleChecks: true,
    supportsKnowledgeGraphValidation: true,
  };

  constructor(private rule: EvaluationProvider, private llm: EvaluationProvider) {}

  async initialize() { await Promise.all([this.rule.initialize(), this.llm.initialize()]); }
  async shutdown() { await Promise.all([this.rule.shutdown(), this.llm.shutdown()]); }
  async health(): Promise<ProviderHealth> {
    const [a, b] = await Promise.all([this.rule.health(), this.llm.health()]);
    const status = a.status === "down" || b.status === "down" ? "degraded" : "healthy";
    return { status, provider_version: this.providerVersion, message: `${a.status}/${b.status}` };
  }
  async statistics(): Promise<ProviderStatistics> {
    const [a, b] = await Promise.all([this.rule.statistics(), this.llm.statistics()]);
    const avg = (x: number, y: number) => (x + y) / 2;
    return {
      latency_ms: a.latency_ms + b.latency_ms,
      cost_usd: a.cost_usd + b.cost_usd,
      throughput_per_min: Math.min(a.throughput_per_min, b.throughput_per_min),
      success_rate: avg(a.success_rate, b.success_rate),
      failure_rate: avg(a.failure_rate, b.failure_rate),
      average_score: avg(a.average_score, b.average_score),
      approval_rate: avg(a.approval_rate, b.approval_rate),
      retry_rate: avg(a.retry_rate, b.retry_rate),
      false_positive_estimate: avg(a.false_positive_estimate, b.false_positive_estimate),
      false_negative_estimate: avg(a.false_negative_estimate, b.false_negative_estimate),
      provider_version: this.providerVersion,
    };
  }

  async evaluate(req: EvaluationRequest): Promise<EvaluationResponse> {
    const start = Date.now();
    const ruleRes = await this.rule.evaluate(req);
    // Skip LLM if rule stage produced a critical/error
    const skipLLM = ruleRes.issues.some((i) => i.severity === "critical" || i.severity === "error");
    const llmRes = skipLLM ? null : await this.llm.evaluate(req);

    const dims: DimensionScore[] = [...ruleRes.dimensionScores, ...(llmRes?.dimensionScores ?? [])];
    const issues = [...ruleRes.issues, ...(llmRes?.issues ?? [])];
    const warnings = [...ruleRes.warnings, ...(llmRes?.warnings ?? [])];
    const recommendations = [...ruleRes.recommendations, ...(llmRes?.recommendations ?? [])];
    const thresholds = { ...DEFAULT_THRESHOLDS, ...(req.thresholds ?? {}) };
    const overallScore = aggregateScore(dims);
    const decision = decide(overallScore, issues, warnings, thresholds);

    return {
      overallScore,
      decision,
      confidence: computeConfidence(dims),
      dimensionScores: dims,
      issues,
      warnings,
      recommendations,
      provider: this.name,
      latency_ms: Date.now() - start,
      cost_usd: (ruleRes.cost_usd ?? 0) + (llmRes?.cost_usd ?? 0),
      trace: [
        ...ruleRes.trace.map((t) => ({ ...t, provider: this.rule.name })),
        ...(llmRes?.trace.map((t) => ({ ...t, provider: this.llm.name })) ?? []),
      ],
      correlationId: req.correlationId,
    };
  }

  async evaluateBatch(reqs: EvaluationRequest[]) { return Promise.all(reqs.map((r) => this.evaluate(r))); }
  async validate(req: EvaluationRequest) {
    const res = await this.evaluate(req);
    return { ok: res.issues.every((i) => i.severity !== "error" && i.severity !== "critical"), issues: res.issues };
  }
  async score(req: EvaluationRequest) { return (await this.evaluate(req)).overallScore; }
  async compare(a: EvaluationRequest, b: EvaluationRequest): Promise<ComparisonResult> {
    const [ra, rb] = await Promise.all([this.evaluate(a), this.evaluate(b)]);
    return { winner: ra.overallScore === rb.overallScore ? "tie" : ra.overallScore > rb.overallScore ? "a" : "b", a: ra, b: rb };
  }
  async explain(res: EvaluationResponse) {
    return `Hybrid evaluation → ${res.decision} (score ${res.overallScore.toFixed(2)}, confidence ${res.confidence.toFixed(2)})`;
  }
}
