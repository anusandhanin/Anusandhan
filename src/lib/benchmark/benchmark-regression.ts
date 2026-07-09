import { aggregate } from "./benchmark-report";
import type { BenchmarkCategory, BenchmarkResult, ProviderAggregate, Regression } from "./types";

export interface RegressionOptions {
  metrics?: Array<keyof ProviderAggregate>;
  warnPct?: number;
  criticalPct?: number;
}

const DEFAULT_METRICS: Array<keyof ProviderAggregate> = [
  "accuracy",
  "reasoning",
  "hallucination",
  "latencyP95",
  "cost",
  "errorRate",
  "malformedJsonRate",
];

const HIGHER_IS_BETTER = new Set<keyof ProviderAggregate>(["accuracy", "reasoning", "formatting", "completeness"]);

export function detectRegressions(
  previous: BenchmarkResult[],
  current: BenchmarkResult[],
  category: BenchmarkCategory,
  opts: RegressionOptions = {},
): Regression[] {
  const warn = opts.warnPct ?? 5;
  const critical = opts.criticalPct ?? 15;
  const metrics = opts.metrics ?? DEFAULT_METRICS;
  const prev = new Map(aggregate(previous, category).map((a) => [`${a.model.provider}::${a.model.model}`, a]));
  const curr = aggregate(current, category);
  const out: Regression[] = [];
  for (const c of curr) {
    const p = prev.get(`${c.model.provider}::${c.model.model}`);
    if (!p) continue;
    for (const metric of metrics) {
      const prevVal = Number(p[metric] ?? 0);
      const currVal = Number(c[metric] ?? 0);
      if (!prevVal && !currVal) continue;
      const rawDelta = currVal - prevVal;
      const worseWhenHigher = !HIGHER_IS_BETTER.has(metric);
      const worse = worseWhenHigher ? rawDelta > 0 : rawDelta < 0;
      if (!worse) continue;
      const deltaPct = prevVal === 0 ? 100 : Math.abs(rawDelta / prevVal) * 100;
      if (deltaPct < warn) continue;
      out.push({
        model: c.model,
        category,
        metric,
        previous: prevVal,
        current: currVal,
        deltaPct,
        severity: deltaPct >= critical ? "critical" : "warn",
      });
    }
  }
  return out;
}
