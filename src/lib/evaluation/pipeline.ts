import type {
  DimensionScore,
  EvaluationDecision,
  EvaluationIssue,
  EvaluationRequest,
  EvaluationResponse,
  Thresholds,
} from "./types";
import { DEFAULT_THRESHOLDS, PIPELINE_STAGES, type PipelineStage } from "./constants";

export type PipelineStageFn = (req: EvaluationRequest, ctx: PipelineContext) => Promise<void> | void;

export type PipelineContext = {
  dimensionScores: DimensionScore[];
  issues: EvaluationIssue[];
  warnings: EvaluationIssue[];
  recommendations: string[];
  trace: EvaluationResponse["trace"];
  thresholds: Thresholds;
};

/**
 * Composable evaluation pipeline. Every stage can be enabled or disabled.
 */
export class EvaluationPipeline {
  private stages = new Map<PipelineStage, PipelineStageFn>();
  private enabled = new Set<PipelineStage>(PIPELINE_STAGES);

  register(stage: PipelineStage, fn: PipelineStageFn) {
    this.stages.set(stage, fn);
    return this;
  }
  disable(stage: PipelineStage) { this.enabled.delete(stage); return this; }
  enable(stage: PipelineStage) { this.enabled.add(stage); return this; }

  async run(req: EvaluationRequest, providerName: string): Promise<EvaluationResponse> {
    const thresholds = { ...DEFAULT_THRESHOLDS, ...(req.thresholds ?? {}) };
    const ctx: PipelineContext = {
      dimensionScores: [],
      issues: [],
      warnings: [],
      recommendations: [],
      trace: [],
      thresholds,
    };
    const start = Date.now();
    for (const stage of PIPELINE_STAGES) {
      if (!this.enabled.has(stage)) continue;
      const fn = this.stages.get(stage);
      if (!fn) continue;
      const t0 = Date.now();
      let ok = true;
      try { await fn(req, ctx); } catch (e) {
        ok = false;
        ctx.issues.push({ code: "PIPELINE_STAGE_FAILED", severity: "error", message: `${stage}: ${(e as Error).message}` });
      }
      ctx.trace.push({ stage, provider: providerName, duration_ms: Date.now() - t0, ok });
    }
    const overallScore = aggregateScore(ctx.dimensionScores);
    const decision = decide(overallScore, ctx.issues, ctx.warnings, thresholds);
    return {
      overallScore,
      decision,
      confidence: computeConfidence(ctx.dimensionScores),
      dimensionScores: ctx.dimensionScores,
      issues: ctx.issues,
      warnings: ctx.warnings,
      recommendations: ctx.recommendations,
      provider: providerName,
      latency_ms: Date.now() - start,
      cost_usd: 0,
      trace: ctx.trace,
      correlationId: req.correlationId,
    };
  }
}

export function aggregateScore(scores: DimensionScore[]): number {
  if (!scores.length) return 1;
  const total = scores.reduce((a, s) => a + s.score * (s.weight ?? 1), 0);
  const weight = scores.reduce((a, s) => a + (s.weight ?? 1), 0);
  return Math.max(0, Math.min(1, total / (weight || 1)));
}

export function computeConfidence(scores: DimensionScore[]): number {
  if (!scores.length) return 0.5;
  const mean = scores.reduce((a, s) => a + s.score, 0) / scores.length;
  const variance = scores.reduce((a, s) => a + (s.score - mean) ** 2, 0) / scores.length;
  return Math.max(0, Math.min(1, 1 - Math.sqrt(variance)));
}

export function decide(
  score: number,
  issues: EvaluationIssue[],
  warnings: EvaluationIssue[],
  thresholds: Thresholds,
): EvaluationDecision {
  const hasCritical = issues.some((i) => i.severity === "critical");
  const hasError = issues.some((i) => i.severity === "error");
  if (hasCritical) return "escalate";
  if (hasError) return "reject";
  if (score < thresholds.minOverallScore) return "retry";
  if (warnings.length > 0) return "approved_with_warnings";
  return "approved";
}
