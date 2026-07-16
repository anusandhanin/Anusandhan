/**
 * RC2 Adaptive Daily Plan — turns RC2 recommendations into an
 * ordered, time-boxed plan that fits available minutes. Each step
 * carries an explicit rationale.
 */

import type { AdaptivePlan, AdaptivePlanStep } from "./types";
import { buildRecommendations } from "./recommendation-engine";
import { computeLearningHealth } from "./learning-intelligence-facade";

export interface AdaptivePlanInput {
  learnerId: string;
  availableMinutes: number;
  energy?: "low" | "medium" | "high";
}

export function buildAdaptivePlan(input: AdaptivePlanInput): AdaptivePlan {
  const health = computeLearningHealth(input.learnerId);
  const recs = buildRecommendations(input.learnerId, 8);

  // Energy shapes the mix: low → recall/reflection, high → practice/mock.
  const bias =
    input.energy === "low" ? { practice: 0.5, revise: 1.2, mock: 0.3, reflect: 1.3 } :
    input.energy === "high" ? { practice: 1.3, revise: 0.9, mock: 1.4, reflect: 0.6 } :
    { practice: 1, revise: 1, mock: 1, reflect: 1 };

  const ranked = recs
    .map((r) => ({ r, w: r.priority * ((bias as Record<string, number>)[r.kind] ?? 1) }))
    .sort((a, b) => b.w - a.w);

  const steps: AdaptivePlanStep[] = [];
  let remaining = Math.max(15, input.availableMinutes);
  let order = 1;
  for (const { r } of ranked) {
    const minutes = Math.min(r.estimateMin, remaining);
    if (minutes < 5) continue;
    steps.push({
      order: order++,
      kind: r.kind,
      title: r.title,
      minutes,
      rationale: r.rationale.join("; "),
    });
    remaining -= minutes;
    if (remaining < 5) break;
  }

  return {
    learnerId: input.learnerId,
    totalMinutes: input.availableMinutes - remaining,
    steps,
    rationale: [
      `Based on Learning Health readiness ${(health.readiness * 100).toFixed(0)}%`,
      `Energy: ${input.energy ?? "medium"}`,
      `Retention ${(health.retention * 100).toFixed(0)}%, focus ${(health.focus * 100).toFixed(0)}%`,
    ],
    confidence: health.confidence,
    updatedAt: new Date().toISOString(),
  };
}
