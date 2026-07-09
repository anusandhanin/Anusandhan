/**
 * Spaced Repetition (Slice 5.2).
 *
 * Additive adaptive review engine. Scheduling is pluggable and separate
 * from storage; the Knowledge Graph consumer picks up persistence via
 * the shared Event Bus. Never writes to the KG directly.
 */

export {
  REVIEW_EVENTS,
  publishReviewEvent,
  type ReviewEventName,
} from "./review-events";

export {
  defaultMemoryState,
  gradeToScore,
  retrievability,
  memoryConfidence,
  updateMemory,
  type Grade,
  type MemoryState,
} from "./memory-model";

export {
  SM2Scheduler,
  AdaptiveScheduler,
  getScheduler,
  registerScheduler,
  listSchedulers,
  type Scheduler,
  type ScheduleInput,
  type ScheduleOutput,
} from "./scheduler";

export {
  projectRetention,
  daysUntilRetention,
  recoveryDifficulty,
  type ForgettingSample,
  type RecoveryDifficulty,
} from "./forgetting-curve";

export {
  computeMastery,
  publishMasteryUpdates,
  type MasteryScope,
  type CardMemorySnapshot,
  type MasteryScore,
} from "./mastery";

export {
  ReviewHistory,
  reviewHistory,
  type ReviewEntry,
} from "./review-history";

export {
  generateQueue,
  startSession,
  recordReview,
  completeSession,
  type QueueMode,
  type QueueOptions,
  type QueuedCard,
  type SessionHandle,
  type ReviewOutcome,
} from "./review-engine";

export {
  recommend,
  type Recommendation,
} from "./review-recommendations";
