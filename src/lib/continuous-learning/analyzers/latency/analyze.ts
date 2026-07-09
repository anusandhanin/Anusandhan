import type { AnalysisResult, ObservabilitySample } from "../../shared/types";
import { avg, draftToRecommendation, newId, nowMs, percentile } from "../../shared/util";

export interface LatencyFindings {
  p50: number;
  p95: number;
  p99: number;
  slowest: Array<{ metric: string; p95: number }>;
}

export function analyzeLatency(samples: ObservabilitySample[]): AnalysisResult<LatencyFindings> {
  const latencyish = samples.filter((s) => /latency|duration|response|ttfb/i.test(s.metric));
  const values = latencyish.map((s) => s.value);
  const p50 = percentile(values, 50);
  const p95 = percentile(values, 95);
  const p99 = percentile(values, 99);

  const byMetric = new Map<string, number[]>();
  for (const s of latencyish) {
    const b = byMetric.get(s.metric) ?? [];
    b.push(s.value);
    byMetric.set(s.metric, b);
  }
  const slowest = [...byMetric.entries()]
    .map(([metric, vs]) => ({ metric, p95: percentile(vs, 95) }))
    .sort((a, b) => b.p95 - a.p95)
    .slice(0, 5);

  const recs = slowest
    .filter((s) => s.p95 > 3000)
    .map((s) =>
      draftToRecommendation({
        title: `Investigate latency spike on ${s.metric}`,
        description: `p95 ${s.p95.toFixed(0)}ms exceeds 3s threshold. Consider streaming, provider switch, or parallelism.`,
        category: "latency",
        impact: "medium",
        confidence: 0.65,
        risk: "low",
        effort: "medium",
        estimatedLatencyReduction: s.p95 * 0.3,
      }),
    );

  return {
    id: newId("analysis"),
    analyzer: "latency",
    ranAt: nowMs(),
    findings: { p50, p95, p99, slowest },
    recommendations: recs,
  };
}

export interface ObservabilityFindings {
  cacheHitRatio?: number;
  errorRate?: number;
  anomalies: Array<{ metric: string; zScore: number; value: number }>;
}

export function analyzeObservability(samples: ObservabilitySample[]): AnalysisResult<ObservabilityFindings> {
  const cache = samples.filter((s) => /cache.hit/i.test(s.metric));
  const errors = samples.filter((s) => /error|failure/i.test(s.metric));
  const anomalies: ObservabilityFindings["anomalies"] = [];

  const byMetric = new Map<string, number[]>();
  for (const s of samples) {
    const b = byMetric.get(s.metric) ?? [];
    b.push(s.value);
    byMetric.set(s.metric, b);
  }
  for (const [metric, vs] of byMetric) {
    if (vs.length < 20) continue;
    const mean = avg(vs);
    const std = Math.sqrt(avg(vs.map((v) => (v - mean) ** 2))) || 1;
    const last = vs[vs.length - 1];
    const z = (last - mean) / std;
    if (Math.abs(z) > 3) anomalies.push({ metric, zScore: z, value: last });
  }

  const findings: ObservabilityFindings = {
    cacheHitRatio: cache.length ? avg(cache.map((s) => s.value)) : undefined,
    errorRate: errors.length ? avg(errors.map((s) => s.value)) : undefined,
    anomalies,
  };

  const recs = anomalies.map((a) =>
    draftToRecommendation({
      title: `Anomaly on ${a.metric}`,
      description: `Value ${a.value.toFixed(2)} deviates ${a.zScore.toFixed(1)}σ from baseline. Investigate upstream provider or workflow change.`,
      category: "observability",
      impact: "medium",
      confidence: 0.6,
      risk: "low",
      effort: "small",
    }),
  );

  return {
    id: newId("analysis"),
    analyzer: "observability",
    ranAt: nowMs(),
    findings,
    recommendations: recs,
  };
}
