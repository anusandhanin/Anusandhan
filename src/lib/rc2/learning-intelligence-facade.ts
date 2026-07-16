/**
 * RC2 Learning Intelligence Facade
 * Reads from existing engines only — never writes model state.
 */

import type { LearningHealth } from "./types";
import { qualityDashboard } from "@/lib/learning-effectiveness";
import { computePersonalizationBiases } from "@/lib/learning-effectiveness";

function clamp01(n: number) { return Math.max(0, Math.min(1, n)); }

/**
 * Compute unified Learning Health. Uses the LEF quality dashboard as
 * the primary evidence source; degrades gracefully when data is thin.
 */
export function computeLearningHealth(userId: string): LearningHealth {
  const dash = qualityDashboard(userId);
  const bias = computePersonalizationBiases(userId);

  const c = dash.overall.components ?? {};
  const retention = clamp01(c.retention ?? 0);
  const mastery = clamp01(c.mastery ?? 0);
  const engagement = clamp01(c.engagement ?? 0);
  const completion = clamp01(c.completion ?? 0);
  const focus = clamp01((engagement + completion) / 2);
  const consistency = clamp01(dash.overall.sample ? Math.log10(1 + dash.overall.sample) / 2 : 0);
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
    masteryVelocity: mastery * 5, // rough concepts/week scaling
    readiness,
    rationale,
    confidence: clamp01(dash.overall.confidence),
    updatedAt: new Date().toISOString(),
  };
}
