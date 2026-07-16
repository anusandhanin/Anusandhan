/**
 * RC6 — One Mastery Model.
 *
 * Deterministic scorer. Every surface that shows a mastery number
 * for a concept MUST derive it through `computeUnifiedMastery` so
 * Home, Classroom, Reader, Flashcards, Quiz and Raman never
 * disagree about the same concept.
 */

import type {
  MasteryContribution, MasterySignals, UnifiedMastery,
} from "./types";

const WEIGHTS: Record<keyof Omit<MasterySignals, "conceptId">, number> = {
  reading: 0.08,
  quizAccuracy: 0.20,
  flashcardRecall: 0.14,
  pyqAccuracy: 0.18,
  mockAccuracy: 0.18,
  revisionRecencyDays: 0.10,
  confidence: 0.05,
  spacedRepetitionScore: 0.07,
};

const LABELS: Record<keyof Omit<MasterySignals, "conceptId">, string> = {
  reading: "Reading coverage",
  quizAccuracy: "Quiz accuracy",
  flashcardRecall: "Flashcard recall",
  pyqAccuracy: "PYQ accuracy",
  mockAccuracy: "Mock performance",
  revisionRecencyDays: "Revision recency",
  confidence: "Self-reported confidence",
  spacedRepetitionScore: "Spaced repetition health",
};

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

/** Recency decays: fresh (<3d) = 1, 30d = 0. */
function recencyToScore(days: number | undefined): number | undefined {
  if (days === undefined) return undefined;
  if (days <= 3) return 1;
  if (days >= 30) return 0;
  return 1 - (days - 3) / 27;
}

function bandFor(score: number): UnifiedMastery["band"] {
  if (score >= 90) return "mastered";
  if (score >= 75) return "strong";
  if (score >= 55) return "proficient";
  if (score >= 30) return "developing";
  return "beginner";
}

function reasonFor(
  key: keyof Omit<MasterySignals, "conceptId">,
  value: number,
): { direction: MasteryContribution["direction"]; reason: string } {
  if (value >= 0.75) return { direction: "positive", reason: `${LABELS[key]} is strong` };
  if (value >= 0.5)  return { direction: "positive", reason: `${LABELS[key]} is healthy` };
  if (value >= 0.3)  return { direction: "neutral",  reason: `${LABELS[key]} is developing` };
  return { direction: "negative", reason: `${LABELS[key]} is limited` };
}

export function computeUnifiedMastery(signals: MasterySignals): UnifiedMastery {
  const normalized: Partial<Record<keyof Omit<MasterySignals, "conceptId">, number>> = {
    reading: signals.reading !== undefined ? clamp01(signals.reading) : undefined,
    quizAccuracy: signals.quizAccuracy !== undefined ? clamp01(signals.quizAccuracy) : undefined,
    flashcardRecall: signals.flashcardRecall !== undefined ? clamp01(signals.flashcardRecall) : undefined,
    pyqAccuracy: signals.pyqAccuracy !== undefined ? clamp01(signals.pyqAccuracy) : undefined,
    mockAccuracy: signals.mockAccuracy !== undefined ? clamp01(signals.mockAccuracy) : undefined,
    revisionRecencyDays: recencyToScore(signals.revisionRecencyDays),
    confidence: signals.confidence !== undefined ? clamp01(signals.confidence) : undefined,
    spacedRepetitionScore: signals.spacedRepetitionScore !== undefined ? clamp01(signals.spacedRepetitionScore) : undefined,
  };

  const contributions: MasteryContribution[] = [];
  let totalWeight = 0;
  let weightedSum = 0;

  (Object.keys(WEIGHTS) as Array<keyof typeof WEIGHTS>).forEach((key) => {
    const value = normalized[key];
    if (value === undefined) return;
    const weight = WEIGHTS[key];
    const contribution = value * weight;
    totalWeight += weight;
    weightedSum += contribution;
    const { direction, reason } = reasonFor(key, value);
    contributions.push({
      key, label: LABELS[key], weight, value,
      contribution: Math.round(contribution * 100) / 100,
      direction, reason,
    });
  });

  const score = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) : 0;
  return {
    conceptId: signals.conceptId,
    score,
    band: bandFor(score),
    contributions: contributions.sort((a, b) => b.contribution - a.contribution),
    updatedAt: new Date().toISOString(),
  };
}

export function explainMastery(mastery: UnifiedMastery): string[] {
  const positives = mastery.contributions.filter((c) => c.direction === "positive").slice(0, 2);
  const negatives = mastery.contributions.filter((c) => c.direction === "negative").slice(0, 2);
  const lines: string[] = [];
  positives.forEach((c) => lines.push(`+ ${c.reason}`));
  negatives.forEach((c) => lines.push(`- ${c.reason}`));
  return lines;
}
