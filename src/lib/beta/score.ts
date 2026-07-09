import type { BetaConfig, CategoryWeight, CheckResult, ReadinessCategory } from "./types";

export const DEFAULT_WEIGHTS: CategoryWeight[] = [
  { category: "security", weight: 0.2 },
  { category: "reliability", weight: 0.15 }, // synthesized from recovery + events
  { category: "performance", weight: 0.15 },
  { category: "evaluation", weight: 0.15 },
  { category: "providers", weight: 0.1 },
  { category: "knowledge-graph", weight: 0.08 },
  { category: "monitoring", weight: 0.05 },
  { category: "recovery", weight: 0.05 },
  { category: "accessibility", weight: 0.03 },
  { category: "documentation", weight: 0.02 },
  { category: "cost", weight: 0.02 },
];

export interface Scoring {
  overall: number;
  byCategory: Record<ReadinessCategory, number>;
  reliability: number;
}

export function scoreResults(results: CheckResult[], config: BetaConfig = {}): Scoring {
  const byCategory: Partial<Record<ReadinessCategory, number[]>> = {};
  for (const r of results) {
    (byCategory[r.category] ??= []).push(r.score);
  }
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 1);
  const cats: Record<ReadinessCategory, number> = {
    security: avg(byCategory.security ?? []),
    performance: avg(byCategory.performance ?? []),
    load: avg(byCategory.load ?? []),
    providers: avg(byCategory.providers ?? []),
    recovery: avg(byCategory.recovery ?? []),
    cache: avg(byCategory.cache ?? []),
    evaluation: avg(byCategory.evaluation ?? []),
    "knowledge-graph": avg(byCategory["knowledge-graph"] ?? []),
    events: avg(byCategory.events ?? []),
    workflow: avg(byCategory.workflow ?? []),
    monitoring: avg(byCategory.monitoring ?? []),
    cost: avg(byCategory.cost ?? []),
    accessibility: avg(byCategory.accessibility ?? []),
    documentation: avg(byCategory.documentation ?? []),
  };

  const reliability = avg([cats.recovery, cats.events, cats.workflow, cats.cache]);
  const weights = config.weights ?? DEFAULT_WEIGHTS;
  let total = 0;
  let weightSum = 0;
  for (const w of weights) {
    const val = w.category === "reliability" ? reliability : cats[w.category];
    if (val === undefined) continue;
    total += val * w.weight;
    weightSum += w.weight;
  }
  const overall = weightSum ? total / weightSum : 0;
  return { overall, byCategory: cats, reliability };
}
