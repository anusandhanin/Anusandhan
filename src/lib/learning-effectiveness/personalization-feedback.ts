/**
 * Personalization feedback — surfaces evidence-driven biases that LIE
 * and Journey generation can consume. Only emits a bias when evidence
 * confidence is high enough; falls back to global defaults otherwise.
 */

import type { CapabilityId } from "@/lib/learning-capabilities";
import { allCapabilityEffectiveness } from "./capability-effectiveness";
import { allStrategyEffectiveness } from "./strategies";
import { allJourneyEffectiveness } from "./journey-effectiveness";

export interface PersonalizationBiases {
  capabilityBoost: Partial<Record<CapabilityId, number>>;   // -0.2 .. +0.2
  strategyBoost: Record<string, number>;
  journeyBoost: Record<string, number>;
  evidenceConfidence: number;                                // 0..1
  reasoning: string[];
}

const CAP_MIN_CONFIDENCE = 0.35;
const STRAT_MIN_CONFIDENCE = 0.35;
const JOURNEY_MIN_CONFIDENCE = 0.35;

function bias(score: number): number {
  // Map 0..1 score onto -0.15..+0.15 bias
  return Math.max(-0.15, Math.min(0.15, (score - 0.5) * 0.3));
}

export function computePersonalizationBiases(userId: string): PersonalizationBiases {
  const capabilityBoost: Partial<Record<CapabilityId, number>> = {};
  const strategyBoost: Record<string, number> = {};
  const journeyBoost: Record<string, number> = {};
  const reasoning: string[] = [];
  let confidenceSum = 0;
  let terms = 0;

  for (const c of allCapabilityEffectiveness(userId)) {
    if (c.score.confidence < CAP_MIN_CONFIDENCE) continue;
    capabilityBoost[c.capability] = bias(c.score.overall);
    reasoning.push(
      `${c.capability}: score ${(c.score.overall * 100).toFixed(0)}% (n=${c.contributions})`,
    );
    confidenceSum += c.score.confidence; terms += 1;
  }
  for (const s of allStrategyEffectiveness(userId)) {
    if (s.score.confidence < STRAT_MIN_CONFIDENCE || s.runs < 3) continue;
    strategyBoost[s.strategyId] = bias(s.score.overall);
    reasoning.push(
      `strategy ${s.strategyId}: ${(s.completionRate * 100).toFixed(0)}% completion, ${s.runs} runs`,
    );
    confidenceSum += s.score.confidence; terms += 1;
  }
  for (const j of allJourneyEffectiveness(userId)) {
    if (j.score.confidence < JOURNEY_MIN_CONFIDENCE || j.runs < 3) continue;
    journeyBoost[j.journeyDefinitionId] = bias(j.score.overall);
    reasoning.push(
      `journey ${j.journeyDefinitionId}: ${(j.completionRate * 100).toFixed(0)}% completion`,
    );
    confidenceSum += j.score.confidence; terms += 1;
  }

  return {
    capabilityBoost,
    strategyBoost,
    journeyBoost,
    evidenceConfidence: terms ? confidenceSum / terms : 0,
    reasoning,
  };
}
