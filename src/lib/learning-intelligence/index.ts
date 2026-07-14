/**
 * Learning Intelligence Engine — public surface (Slice 17.8).
 *
 * Additive. Coordinates Reader / Notes / Flashcards / Practice /
 * Revision / Mocks / Daily Mission / Raman / Analytics into one coherent
 * learning strategy. Reuses (via injected signals) all existing engines;
 * never duplicates mastery, scheduling, or analytics computations.
 */

export {
  LEARNING_EVENTS,
  publishLearningEvent,
  type LearningEventName,
} from "./learning-events";

export {
  emptySignals,
  mergeSignals,
  type LearningSignals,
  type ReadingBehavior,
  type NotesActivity,
  type FlashcardsActivity,
  type PracticeActivity,
  type RevisionActivity,
  type MocksActivity,
  type StudyHabits,
  type MasterySignals,
  type ExamSignals,
} from "./learning-signals";

export {
  buildProfile,
  updatePreferences,
  type LearningProfile,
  type LearningPreferences,
  type ExplanationDepth,
  type PersonalizationStyle,
} from "./learning-profile";

export {
  computePriorities,
  type BucketPriority,
  type PriorityBucket,
} from "./learning-priorities";

export {
  recommendNextActions,
  type NextAction,
  type NextActionKind,
} from "./learning-recommendations";

export {
  generateInsights,
  type LearningInsight,
  type LearningInsightKind,
} from "./learning-insights";

export {
  buildDailyStrategy,
  type DailyStrategy,
  type StudyMomentum,
} from "./learning-strategy";

export {
  ingestSignals,
  getSignals,
  getProfile,
  nextActions,
  insights,
  dailyStrategy,
  _resetLearningStateForTests,
} from "./learning-state";

// --- Decision Layer (P25 — Learning Intelligence Engine) ---
export * from "./engine";
