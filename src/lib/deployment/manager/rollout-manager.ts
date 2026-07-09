import type { CanaryMetrics, CanaryStep, CanaryThresholds } from "../types";

export const DEFAULT_CANARY_STEPS: CanaryStep[] = [
  { percent: 1 }, { percent: 5 }, { percent: 10 },
  { percent: 25 }, { percent: 50 }, { percent: 100 },
];

export function canaryHealthy(m: CanaryMetrics, t: CanaryThresholds): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (t.maxErrorRate !== undefined && m.errorRate > t.maxErrorRate) reasons.push(`errorRate ${m.errorRate} > ${t.maxErrorRate}`);
  if (t.maxLatencyP95Ms !== undefined && m.latencyP95Ms > t.maxLatencyP95Ms) reasons.push(`latency ${m.latencyP95Ms} > ${t.maxLatencyP95Ms}`);
  if (t.maxCostDeltaPct !== undefined && m.costDeltaPct > t.maxCostDeltaPct) reasons.push(`cost Δ ${m.costDeltaPct} > ${t.maxCostDeltaPct}`);
  if (t.minEvaluationScore !== undefined && m.evaluationScore < t.minEvaluationScore) reasons.push(`eval ${m.evaluationScore} < ${t.minEvaluationScore}`);
  return { ok: reasons.length === 0, reasons };
}

export class RolloutManager {
  constructor(
    private steps: CanaryStep[] = DEFAULT_CANARY_STEPS,
    private thresholds: CanaryThresholds = { maxErrorRate: 0.02, maxLatencyP95Ms: 2500, maxCostDeltaPct: 25, minEvaluationScore: 0.8 },
  ) {}
  async execute(measure: (step: CanaryStep) => Promise<CanaryMetrics>) {
    const results: { step: CanaryStep; metrics: CanaryMetrics; aborted: boolean }[] = [];
    for (const step of this.steps) {
      const metrics = await measure(step);
      const { ok } = canaryHealthy(metrics, this.thresholds);
      results.push({ step, metrics, aborted: !ok });
      if (!ok) break;
    }
    return results;
  }
}
