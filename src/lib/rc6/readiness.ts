/**
 * RC6 — Readiness prediction.
 *
 * Not a single global percentage — a per-topic band so students
 * can prioritise time. Deterministic and explainable; sits on top
 * of `computeUnifiedMastery`.
 */

import { computeUnifiedMastery } from "./mastery";
import type { ReadinessBand, ReadinessEstimate, ReadinessSignals } from "./types";

function bandFor(score: number): ReadinessBand {
  if (score >= 82) return "ready";
  if (score >= 65) return "nearly-ready";
  if (score >= 45) return "needs-revision";
  return "high-risk";
}

function suggestionFor(band: ReadinessBand): string {
  switch (band) {
    case "ready": return "Keep this topic warm with a light revision.";
    case "nearly-ready": return "One focused practice set will lock this in.";
    case "needs-revision": return "Revisit core concepts, then attempt PYQs.";
    case "high-risk": return "Rebuild fundamentals before attempting more questions.";
  }
}

export function estimateReadiness(signals: ReadinessSignals): ReadinessEstimate {
  const mastery = computeUnifiedMastery(signals);
  // blend mastery with retention & practice volume
  const retention = signals.retention ?? mastery.score / 100;
  const practice = signals.practiceVolume ?? (signals.pyqAccuracy !== undefined ? 0.6 : 0.3);
  const blended = mastery.score * 0.7 + retention * 100 * 0.2 + practice * 100 * 0.1;
  const score = Math.round(blended);
  const band = bandFor(score);
  const reasons = mastery.contributions.slice(0, 3).map((c) => c.reason);
  if (retention < 0.5) reasons.push("Retention has slipped since last review");
  if (practice < 0.4) reasons.push("Limited recent practice on this topic");
  return {
    conceptId: signals.conceptId,
    score,
    band,
    reasons,
    suggestedAction: suggestionFor(band),
    updatedAt: new Date().toISOString(),
  };
}
