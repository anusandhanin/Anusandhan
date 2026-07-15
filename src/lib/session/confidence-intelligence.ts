/**
 * Confidence Intelligence — 2x2 of correctness × confidence.
 * Pure. Consumed by SessionComplete + insights panel.
 */
import type { SessionAnswer } from "./types";

export interface ConfidenceQuadrants {
  correctHigh: number;   // mastery
  correctLow: number;    // low-confidence mastery — celebrate + reinforce
  wrongHigh: number;     // illusion of competence — priority fix
  wrongLow: number;      // known unknown — normal learning
  total: number;
}

export interface ConfidenceInsights {
  quadrants: ConfidenceQuadrants;
  illusionRate: number;         // wrongHigh / total
  luckyGuessRate: number;       // correctLow / total
  masteryRate: number;          // correctHigh / total
  confidenceMatch: number;      // (correctHigh + wrongLow) / total — calibration
  headline: string;
}

export function analyzeConfidence(answers: SessionAnswer[]): ConfidenceInsights {
  const q: ConfidenceQuadrants = { correctHigh: 0, correctLow: 0, wrongHigh: 0, wrongLow: 0, total: 0 };
  for (const a of answers) {
    if (!a.confidence) continue;
    q.total++;
    const high = a.confidence === "high";
    if (a.correct && high) q.correctHigh++;
    else if (a.correct && !high) q.correctLow++;
    else if (!a.correct && high) q.wrongHigh++;
    else q.wrongLow++;
  }
  const safe = q.total || 1;
  const illusion = q.wrongHigh / safe;
  const lucky = q.correctLow / safe;
  const mastery = q.correctHigh / safe;
  const match = (q.correctHigh + q.wrongLow) / safe;

  let headline = "Your confidence tracks your skill — well calibrated.";
  if (q.total === 0) headline = "Rate your confidence next time to unlock insights.";
  else if (illusion >= 0.25) headline = "Careful — a few over-confident misses. Slow down on tricky ones.";
  else if (lucky >= 0.3) headline = "You know more than you think. Trust the reps.";
  else if (mastery >= 0.6) headline = "Deep, confident mastery on this set.";

  return {
    quadrants: q,
    illusionRate: illusion,
    luckyGuessRate: lucky,
    masteryRate: mastery,
    confidenceMatch: match,
    headline,
  };
}
