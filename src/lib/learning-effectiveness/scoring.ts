/**
 * Effectiveness scoring — composite score derived from observations
 * that already exist in the store. Weights favor retention / mastery /
 * confidence, then completion, then acceptance.
 */

import type {
  EffectivenessScore,
  EvidenceMetric,
  OutcomeObservation,
} from "./types";

const WEIGHTS: Record<EvidenceMetric, number> = {
  retention: 0.18,
  mastery: 0.16,
  confidence: 0.12,
  accuracy: 0.14,
  completion: 0.14,
  reattempt_performance: 0.10,
  review_rate: 0.06,
  engagement: 0.05,
  recommendation_acceptance: 0.05,
};

function clamp01(n: number): number { return Math.max(0, Math.min(1, n)); }

function avg(list: number[]): number {
  return list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0;
}

function normaliseValue(metric: EvidenceMetric, value: number, delta?: number): number {
  if (typeof delta === "number") {
    // reward positive deltas up to +0.5 on any 0..1 metric
    return clamp01(0.5 + delta);
  }
  if (metric === "accuracy" || metric === "completion" || metric === "engagement"
      || metric === "review_rate" || metric === "recommendation_acceptance"
      || metric === "retention" || metric === "mastery" || metric === "confidence"
      || metric === "reattempt_performance") {
    return clamp01(value);
  }
  return clamp01(value);
}

export function scoreFromObservations(observations: OutcomeObservation[]): EffectivenessScore {
  if (!observations.length) {
    return { overall: 0, components: {}, sample: 0, confidence: 0, updatedAt: new Date().toISOString() };
  }
  const byMetric = new Map<EvidenceMetric, number[]>();
  for (const o of observations) {
    const list = byMetric.get(o.metric) ?? [];
    list.push(normaliseValue(o.metric, o.value, o.delta));
    byMetric.set(o.metric, list);
  }
  const components: Partial<Record<EvidenceMetric, number>> = {};
  let weightedSum = 0;
  let weightUsed = 0;
  for (const [metric, values] of byMetric) {
    const mean = avg(values);
    components[metric] = mean;
    const w = WEIGHTS[metric] ?? 0.05;
    weightedSum += mean * w;
    weightUsed += w;
  }
  const overall = weightUsed ? clamp01(weightedSum / weightUsed) : 0;
  const sample = observations.length;
  const confidence = clamp01(Math.log10(1 + sample) / 2); // ~0.5 at 10, ~1 at 100
  return { overall, components, sample, confidence, updatedAt: new Date().toISOString() };
}

export function evaluateExpectation(
  observations: OutcomeObservation[],
  metric: EvidenceMetric,
  direction: "increase" | "decrease" | "stable",
  targetDelta = 0.05,
): { met: boolean; observedDelta: number; sample: number } {
  const filtered = observations.filter((o) => o.metric === metric);
  const deltas = filtered.map((o) => o.delta ?? 0);
  const observedDelta = avg(deltas);
  let met = false;
  if (direction === "increase") met = observedDelta >= targetDelta;
  else if (direction === "decrease") met = observedDelta <= -targetDelta;
  else met = Math.abs(observedDelta) <= targetDelta;
  return { met, observedDelta, sample: filtered.length };
}
