/**
 * RC2 Learning Intelligence Facade
 * Reads from existing engines only — never writes model state.
 */

import type { LearningHealth } from "./types";
import {
  allCapabilityEffectiveness,
  computePersonalizationBiases,
  listObservations,
} from "@/lib/learning-effectiveness";

function clamp01(n: number) { return Math.max(0, Math.min(1, n)); }
function avg(nums: number[]) { return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0; }

/**
 * Compute unified Learning Health. Uses LEF capability scores +
 * observation stream; degrades gracefully when data is thin.
 */
export function computeLearningHealth(userId: string): LearningHealth {
  const caps = allCapabilityEffectiveness(userId);
  const obs = listObservations(userId);
  const bias = computePersonalizationBiases(userId);

  const meanScore = avg(caps.map((c) => c.score.overall));
  const meanConfidence = avg(caps.map((c) => c.score.confidence));
  const componentAvg = (metric: string) =>
    avg(
      caps
        .map((c) => (c.averageContribution as Record<string, number | undefined>)[metric])
        .filter((v): v is number => typeof v === "number"),
    );

  const retention = clamp01(componentAvg("retention") || meanScore);
  const mastery = clamp01(componentAvg("mastery") || meanScore);
  const engagement = clamp01(componentAvg("engagement"));
  const completion = clamp01(componentAvg("completion"));
  const focus = clamp01((engagement + completion) / 2);
  const consistency = clamp01(obs.length ? Math.log10(1 + obs.length) / 2 : 0);
  const readiness = clamp01(0.4 * mastery + 0.3 * retention + 0.2 * completion + 0.1 * focus);

  const rationale: string[] = [];
  if (retention) rationale.push(`Retention evidence: ${(retention * 100).toFixed(0)}%`);
  if (mastery) rationale.push(`Mastery signal: ${(mastery * 100).toFixed(0)}%`);
  if (bias.reasoning.length) rationale.push(...bias.reasoning.slice(0, 3));
  if (!rationale.length) rationale.push("Insufficient evidence yet — keep studying to unlock insights.");

  return {
    retention,
    focus,
    consistency,
    masteryVelocity: mastery * 5,
    readiness,
    rationale,
    confidence: clamp01(meanConfidence),
    updatedAt: new Date().toISOString(),
  };
}
