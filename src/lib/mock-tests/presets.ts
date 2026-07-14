/**
 * Adaptive Mock Presets — turn a learning intent into a self-configured
 * mock test blueprint. The engine consumes these defaults so students
 * rarely have to fiddle with sliders unless they choose to.
 *
 * Pure functions. No new analytics, no engine changes.
 */

import type { MockLaunchPayload, MockLearningIntent } from "./launch-contract";
import type { Personalization } from "./personalization";

export type MockDifficulty = "easy" | "medium" | "hard" | "expert" | "mixed";

export interface MockPreset {
  /** Human-readable label shown by adaptive surfaces. */
  label: string;
  /** Short reason the student sees before launching. */
  rationale: string;
  questionCount: number;
  timeLimitMin: number | null; // null → untimed
  difficulty: MockDifficulty;
  /** How to select questions. */
  questionMix:
    | "recent-concepts"
    | "weak-only"
    | "spaced-repetition"
    | "full-syllabus"
    | "uncertain-only"
    | "incorrect-only"
    | "mixed";
  retryIncorrectFirst?: boolean;
  explanationsInline?: boolean;
  adaptiveHints?: boolean;
  weightedDistribution?: boolean;
}

const BASE_PRESETS: Record<MockLearningIntent, MockPreset> = {
  "daily-mission": {
    label: "Daily Mission Mock",
    rationale: "10 questions across today's focus concepts.",
    questionCount: 10, timeLimitMin: 15, difficulty: "mixed",
    questionMix: "recent-concepts",
  },
  "weak-topic": {
    label: "Weak-Topic Practice",
    rationale: "Retry your incorrect questions on the topics that need work.",
    questionCount: 15, timeLimitMin: 20, difficulty: "medium",
    questionMix: "weak-only", retryIncorrectFirst: true, adaptiveHints: true,
  },
  revision: {
    label: "Revision Mock",
    rationale: "Spaced repetition on forgotten and previously incorrect items.",
    questionCount: 20, timeLimitMin: 25, difficulty: "mixed",
    questionMix: "spaced-repetition", retryIncorrectFirst: true,
  },
  "exam-readiness": {
    label: "Full-Length Exam Mock",
    rationale: "Official pattern, real timing, weighted syllabus distribution.",
    questionCount: 100, timeLimitMin: 180, difficulty: "mixed",
    questionMix: "full-syllabus", weightedDistribution: true,
  },
  "confidence-check": {
    label: "Confidence Check",
    rationale: "Focused set on concepts you feel uncertain about.",
    questionCount: 12, timeLimitMin: 15, difficulty: "medium",
    questionMix: "uncertain-only", adaptiveHints: true,
  },
  recovery: {
    label: "Recovery Mock",
    rationale: "Only your previously incorrect questions, with inline explanations.",
    questionCount: 15, timeLimitMin: null, difficulty: "easy",
    questionMix: "incorrect-only", retryIncorrectFirst: true, explanationsInline: true,
  },
  practice: {
    label: "Adaptive Practice",
    rationale: "A balanced mix that adjusts as you go.",
    questionCount: 20, timeLimitMin: 25, difficulty: "mixed",
    questionMix: "mixed", adaptiveHints: true,
  },
  assessment: {
    label: "Assessment Mock",
    rationale: "Timed test to gauge current standing.",
    questionCount: 30, timeLimitMin: 45, difficulty: "mixed",
    questionMix: "full-syllabus", weightedDistribution: true,
  },
  streak: {
    label: "Streak-Keeper Mock",
    rationale: "Quick session to keep your streak alive.",
    questionCount: 5, timeLimitMin: 5, difficulty: "easy",
    questionMix: "recent-concepts",
  },
  review: {
    label: "Review Session",
    rationale: "Walk back through recent attempt highlights.",
    questionCount: 10, timeLimitMin: null, difficulty: "mixed",
    questionMix: "mixed", explanationsInline: true,
  },
  recommendation: {
    label: "Recommended Mock",
    rationale: "Selected for you based on your recent activity.",
    questionCount: 15, timeLimitMin: 20, difficulty: "mixed",
    questionMix: "mixed", adaptiveHints: true,
  },
  scheduled: {
    label: "Scheduled Mock",
    rationale: "From your study plan.",
    questionCount: 20, timeLimitMin: 25, difficulty: "mixed",
    questionMix: "mixed",
  },
};

/** Look up the base preset for an intent. */
export function presetForIntent(intent: MockLearningIntent | undefined): MockPreset | null {
  if (!intent) return null;
  return BASE_PRESETS[intent] ?? null;
}

/**
 * Resolve a preset with personalization applied on top. Personalization
 * only nudges — it never changes the intent's fundamental shape.
 */
export function resolvePreset(
  payload: MockLaunchPayload,
  personalization?: Personalization,
): MockPreset | null {
  const base = presetForIntent(payload.intent);
  if (!base) return null;
  if (!personalization) return base;

  const tuned: MockPreset = { ...base };

  // Tighter budget for low-momentum students.
  if (personalization.momentum === "low" && tuned.questionCount > 10) {
    tuned.questionCount = Math.max(8, Math.round(tuned.questionCount * 0.75));
    if (tuned.timeLimitMin) tuned.timeLimitMin = Math.round(tuned.timeLimitMin * 0.75);
  }
  // Bump difficulty for high performers.
  if (personalization.accuracyPct != null && personalization.accuracyPct >= 85) {
    if (tuned.difficulty === "easy") tuned.difficulty = "medium";
    else if (tuned.difficulty === "medium") tuned.difficulty = "hard";
  }
  // Fold in weak topics when meaningful.
  if (personalization.weakTopics.length > 0 && tuned.questionMix === "mixed") {
    tuned.questionMix = "weak-only";
  }
  return tuned;
}
