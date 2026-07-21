/**
 * Learning Health Score.
 *
 * One deterministic universal score (0..100) blended from signals
 * every subsystem already tracks. No new stores; the caller passes
 * whatever it has and the function degrades gracefully.
 */
import type {
  HealthBand, HealthComponent, HealthComponentKey,
  IntelligenceInputs, LearningHealthScore, UnifiedMastery,
} from "./types";

const WEIGHTS: Record<HealthComponentKey, number> = {
  consistency: 0.12,
  retention:   0.14,
  revision:    0.12,
  coverage:    0.10,
  quiz:        0.14,
  reading:     0.08,
  practice:    0.12,
  mocks:       0.10,
  flashcards:  0.08,
};

const LABELS: Record<HealthComponentKey, string> = {
  consistency: "Consistency",
  retention:   "Retention",
  revision:    "Revision",
  coverage:    "Coverage",
  quiz:        "Quiz accuracy",
  reading:     "Reading",
  practice:    "Practice",
  mocks:       "Mock tests",
  flashcards:  "Flashcards",
};

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0);

function avg(pick: (m: UnifiedMastery["contributions"][number]) => number | undefined,
             masteries: UnifiedMastery[]): number | undefined {
  const vals: number[] = [];
  for (const m of masteries) for (const c of m.contributions) {
    const v = pick(c); if (v !== undefined) vals.push(v);
  }
  if (!vals.length) return undefined;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function bandFor(score: number): HealthBand {
  if (score >= 85) return "excellent";
  if (score >= 65) return "good";
  if (score >= 40) return "needs-work";
  return "at-risk";
}

function hintFor(key: HealthComponentKey, value: number): string {
  if (value >= 75) return `${LABELS[key]} looks strong.`;
  if (value >= 50) return `${LABELS[key]} is on track.`;
  if (value >= 25) return `${LABELS[key]} needs a nudge.`;
  return `${LABELS[key]} needs attention.`;
}

export function computeLearningHealth(inputs: IntelligenceInputs): LearningHealthScore {
  const { masteries } = inputs;
  const values: Partial<Record<HealthComponentKey, number>> = {};

  // Component-level derivations from mastery contributions (already normalised).
  const quiz = avg((c) => (c.key === "quizAccuracy" ? c.value : undefined), masteries);
  if (quiz !== undefined) values.quiz = quiz * 100;

  const reading = avg((c) => (c.key === "reading" ? c.value : undefined), masteries);
  if (reading !== undefined) values.reading = reading * 100;

  const flashcards = avg((c) => (c.key === "flashcardRecall" ? c.value : undefined), masteries);
  if (flashcards !== undefined) values.flashcards = flashcards * 100;

  const pyq = avg((c) => (c.key === "pyqAccuracy" ? c.value : undefined), masteries);
  if (pyq !== undefined) values.practice = pyq * 100;

  const mock = avg((c) => (c.key === "mockAccuracy" ? c.value : undefined), masteries);
  if (mock !== undefined) values.mocks = mock * 100;

  const retention = avg((c) => (c.key === "spacedRepetitionScore" ? c.value : undefined), masteries);
  if (retention !== undefined) values.retention = retention * 100;

  const recency = avg((c) => (c.key === "revisionRecencyDays" ? c.value : undefined), masteries);
  if (recency !== undefined) {
    const dueDrag = inputs.dueRevisionCount ? Math.max(0, 1 - inputs.dueRevisionCount / 20) : 1;
    values.revision = clamp01(recency * dueDrag) * 100;
  }

  if (inputs.studyDaysThisWeek !== undefined) {
    values.consistency = clamp01(inputs.studyDaysThisWeek / 7) * 100;
  } else if (inputs.streakDays !== undefined) {
    values.consistency = clamp01(inputs.streakDays / 7) * 100;
  }

  if (inputs.syllabusConceptCount && inputs.syllabusConceptCount > 0) {
    values.coverage = clamp01(masteries.length / inputs.syllabusConceptCount) * 100;
  }

  const components: HealthComponent[] = [];
  let totalWeight = 0;
  let weightedSum = 0;

  (Object.keys(WEIGHTS) as HealthComponentKey[]).forEach((key) => {
    const value = values[key];
    if (value === undefined) return;
    const weight = WEIGHTS[key];
    const contribution = (value / 100) * weight;
    totalWeight += weight;
    weightedSum += contribution;
    components.push({
      key, label: LABELS[key], weight,
      value: Math.round(value),
      contribution: Math.round(contribution * 100) / 100,
      hint: hintFor(key, value),
    });
  });

  const score = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) : 0;
  const band = bandFor(score);
  const headline =
    band === "excellent" ? "You're in peak learning shape."
    : band === "good" ? "Momentum is healthy — keep going."
    : band === "needs-work" ? "A short focused session would lift this."
    : "Let's rebuild fundamentals together.";

  return {
    score, band, headline,
    components: components.sort((a, b) => b.contribution - a.contribution),
    updatedAt: new Date().toISOString(),
  };
}
