/**
 * Priority Scoring — ranks any candidate action against a LearningState.
 *
 * Every input factor is optional. Scoring is transparent: the returned
 * object includes the contributing components so consumers can explain
 * "why" (see engine/next-best-action.ts).
 */

import type { LearningState } from "./state";

export interface PriorityFactors {
  importance?: number;         // 0..1 — how core to goal
  urgency?: number;            // 0..1 — time-sensitive?
  retentionDecay?: number;     // 0..1 — how much has faded
  masteryGap?: number;         // 0..1 — 1 - mastery
  confidenceGap?: number;      // 0..1 — 1 - confidence
  freshness?: number;          // 0..1 — inverse of recent recommendation age
  streakBoost?: number;        // 0..1
  fatiguePenalty?: number;     // 0..1 — subtract when student is tired
}

export interface PriorityScore {
  score: number;              // 0..1
  components: Required<PriorityFactors>;
}

const W = {
  importance: 0.14,
  urgency: 0.22,
  retentionDecay: 0.16,
  masteryGap: 0.14,
  confidenceGap: 0.10,
  freshness: 0.10,
  streakBoost: 0.06,
  examPressure: 0.08,
};

function clamp01(n: number): number { return Math.max(0, Math.min(1, n)); }

function pressureWeight(state: LearningState): number {
  switch (state.examPressure) {
    case "critical":    return 1;
    case "imminent":    return 0.8;
    case "approaching": return 0.55;
    case "distant":     return 0.25;
    default:            return 0.15;
  }
}

export function scorePriority(
  state: LearningState,
  factors: PriorityFactors,
): PriorityScore {
  const c: Required<PriorityFactors> = {
    importance:      clamp01(factors.importance      ?? 0.5),
    urgency:         clamp01(factors.urgency         ?? 0.3),
    retentionDecay:  clamp01(factors.retentionDecay  ?? 1 - state.retention),
    masteryGap:      clamp01(factors.masteryGap      ?? 1 - state.readiness),
    confidenceGap:   clamp01(factors.confidenceGap   ?? 1 - state.confidence),
    freshness:       clamp01(factors.freshness       ?? 0.5),
    streakBoost:     clamp01(factors.streakBoost     ?? state.consistency),
    fatiguePenalty:  clamp01(factors.fatiguePenalty  ?? (state.fatigue === "burnt" ? 0.6 : state.fatigue === "tired" ? 0.3 : 0)),
  };

  const raw =
    W.importance     * c.importance     +
    W.urgency        * c.urgency        +
    W.retentionDecay * c.retentionDecay +
    W.masteryGap     * c.masteryGap     +
    W.confidenceGap  * c.confidenceGap  +
    W.freshness      * c.freshness      +
    W.streakBoost    * c.streakBoost    +
    W.examPressure   * pressureWeight(state);

  return { score: clamp01(raw - c.fatiguePenalty * 0.15), components: c };
}
