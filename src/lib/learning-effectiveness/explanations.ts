/**
 * Explanation API — turns a recommendation, strategy or journey
 * evaluation into a compact, human-readable narrative. No LLM calls.
 */

import { evaluateRecommendation, listRecommendationEvaluations } from "./recommendations";
import { strategyEffectiveness } from "./strategies";
import { journeyEffectiveness } from "./journey-effectiveness";
import { capabilityEffectiveness } from "./capability-effectiveness";
import type { CapabilityId } from "@/lib/learning-capabilities";

export interface EffectivenessExplanation {
  headline: string;
  confidence: "low" | "moderate" | "high";
  bullets: string[];
}

function confidenceBand(c: number): "low" | "moderate" | "high" {
  if (c >= 0.6) return "high";
  if (c >= 0.3) return "moderate";
  return "low";
}

export function explainRecommendation(
  userId: string, id: string,
): EffectivenessExplanation | null {
  const ev = evaluateRecommendation(userId, id);
  if (!ev) return null;
  const bullets: string[] = [];
  bullets.push(`Reason: ${ev.recommendation.reason}`);
  if (ev.expectationsTotal) {
    bullets.push(`Expectations met: ${ev.expectationsMet}/${ev.expectationsTotal}`);
  }
  bullets.push(`Observations: ${ev.observationCount}`);
  bullets.push(...ev.explanation);
  if (!ev.recommendation.expected?.length) {
    const priors = listRecommendationEvaluations(userId)
      .filter((r) => r.recommendation.capability === ev.recommendation.capability && r.successful).length;
    if (priors > 0) bullets.push(`${priors} prior successful recommendation(s) for this capability.`);
  }
  return {
    headline: ev.successful
      ? "Recommendation is working"
      : ev.observationCount === 0
        ? "Awaiting evidence"
        : "Not yet meeting expectations",
    confidence: confidenceBand(ev.score.confidence),
    bullets,
  };
}

export function explainStrategy(
  userId: string, strategyId: string,
): EffectivenessExplanation | null {
  const e = strategyEffectiveness(userId, strategyId);
  if (!e) return null;
  return {
    headline: `${strategyId}: ${(e.score.overall * 100).toFixed(0)}%`,
    confidence: confidenceBand(e.score.confidence),
    bullets: [
      `Runs: ${e.runs}`,
      `Completion rate: ${(e.completionRate * 100).toFixed(0)}%`,
      ...Object.entries(e.averageGain).map(
        ([m, v]) => `${m}: ${(Number(v) * 100).toFixed(0)}%`,
      ),
    ],
  };
}

export function explainJourney(
  userId: string, journeyDefinitionId: string,
): EffectivenessExplanation | null {
  const e = journeyEffectiveness(userId, journeyDefinitionId);
  if (!e) return null;
  const bullets: string[] = [
    `Runs: ${e.runs}`,
    `Completion rate: ${(e.completionRate * 100).toFixed(0)}%`,
    `Average duration: ${Math.round(e.averageDurationMin)} min`,
    `Interruptions: ${(e.interruptionRate * 100).toFixed(0)}%`,
  ];
  if (e.dropOffStep) bullets.push(`Common drop-off: ${e.dropOffStep}`);
  if (e.recoveryEvents) bullets.push(`Recovery detours: ${e.recoveryEvents}`);
  return {
    headline: `${journeyDefinitionId}: ${(e.score.overall * 100).toFixed(0)}%`,
    confidence: confidenceBand(e.score.confidence),
    bullets,
  };
}

export function explainCapability(
  userId: string, capability: CapabilityId,
): EffectivenessExplanation | null {
  const e = capabilityEffectiveness(userId, capability);
  if (!e) return null;
  return {
    headline: `${capability}: ${(e.score.overall * 100).toFixed(0)}%`,
    confidence: confidenceBand(e.score.confidence),
    bullets: [
      `Contributions: ${e.contributions}`,
      ...Object.entries(e.averageContribution).map(
        ([m, v]) => `${m}: ${(Number(v) * 100).toFixed(0)}%`,
      ),
    ],
  };
}
