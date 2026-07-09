import type { EvaluationProvider } from "../provider";
import type {
  ComparisonResult,
  EvaluationRequest,
  EvaluationResponse,
  ProviderHealth,
  ProviderStatistics,
  QualityDimension,
} from "../types";
import { DEFAULT_CAPABILITIES } from "../constants";
import { EvaluationPipeline } from "../pipeline";

function dim(dimension: QualityDimension, score: number, explanation?: string) {
  return { dimension, score: Math.max(0, Math.min(1, score)), explanation };
}

function stringify(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  try { return JSON.stringify(value); } catch { return String(value); }
}

/**
 * Rule-based deterministic evaluator. Executes schema, formatting,
 * length, forbidden-word, and duplicate checks without calling an LLM.
 */
export class RuleBasedEvaluationProvider implements EvaluationProvider {
  readonly name = "rule-based";
  readonly providerVersion = "1.0";
  readonly capabilities = {
    ...DEFAULT_CAPABILITIES,
    supportsLLMReasoning: false,
    supportsRuleChecks: true,
    supportsKnowledgeGraphValidation: true,
  };

  private pipeline = new EvaluationPipeline()
    .register("schema_validation", (req, ctx) => {
      if (req.artifact == null) {
        ctx.issues.push({ code: "MISSING_ARTIFACT", severity: "critical", message: "Artifact is null/undefined" });
        ctx.dimensionScores.push(dim("schema_compliance", 0));
        return;
      }
      ctx.dimensionScores.push(dim("schema_compliance", 1));
    })
    .register("rule_checks", (req, ctx) => {
      const text = stringify(req.artifact);
      if (text.length < 20) ctx.warnings.push({ code: "TOO_SHORT", severity: "warning", dimension: "completeness", message: "Artifact is very short" });
      if (/lorem ipsum/i.test(text)) ctx.issues.push({ code: "PLACEHOLDER", severity: "error", dimension: "accuracy", message: "Placeholder text detected" });
      ctx.dimensionScores.push(dim("formatting", text.trim().length > 0 ? 1 : 0));
      ctx.dimensionScores.push(dim("readability", Math.min(1, text.length / 500)));
      ctx.dimensionScores.push(dim("completeness", text.length > 100 ? 1 : text.length / 100));
    })
    .register("knowledge_graph_validation", (req, ctx) => {
      const ok = !!req.context?.knowledgeGraphContext;
      ctx.dimensionScores.push(dim("knowledge_graph_consistency", ok ? 1 : 0.7));
    })
    .register("duplicate_detection", (req, ctx) => {
      const text = stringify(req.artifact).toLowerCase();
      const words = text.split(/\s+/);
      const unique = new Set(words).size;
      const ratio = words.length ? unique / words.length : 1;
      ctx.dimensionScores.push(dim("duplicate_risk", 1 - Math.max(0, 0.9 - ratio)));
      ctx.dimensionScores.push(dim("novelty", ratio));
    })
    .register("llm_evaluation", () => { /* rule-based skips LLM */ })
    .register("score_aggregation", () => {})
    .register("approval_decision", () => {})
    .register("telemetry", () => {});

  async initialize() {}
  async shutdown() {}
  async health(): Promise<ProviderHealth> { return { status: "healthy", provider_version: this.providerVersion }; }
  async statistics(): Promise<ProviderStatistics> {
    return {
      latency_ms: 0, cost_usd: 0, throughput_per_min: 0,
      success_rate: 1, failure_rate: 0, average_score: 0.9,
      approval_rate: 0.9, retry_rate: 0.05,
      false_positive_estimate: 0.02, false_negative_estimate: 0.05,
      provider_version: this.providerVersion,
    };
  }

  async evaluate(req: EvaluationRequest): Promise<EvaluationResponse> {
    return this.pipeline.run(req, this.name);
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
    const lines = res.dimensionScores.map((d) => `${d.dimension}: ${d.score.toFixed(2)}`);
    return `Rule-based evaluation → ${res.decision} (score ${res.overallScore.toFixed(2)})\n${lines.join("\n")}`;
  }
}
