/**
 * AI Study Session Engine — public surface (Slice 17.9).
 *
 * Additive. Coordinates Reader → Notes → AI Tutor → Flashcards →
 * Practice → Revision → Reflection into a single AI-guided session.
 * Reuses (via injected context / outcomes) Learning Intelligence, Daily
 * Mission, Knowledge Graph, Practice, Revision, Flashcards, Reader,
 * Notes and Raman. Never duplicates their planning or scheduling logic.
 */

export {
  SESSION_EVENTS,
  publishSessionEvent,
  type SessionEventName,
} from "./session-events";

export {
  canonicalFlow,
  totalMinutes,
  step,
  type StudyStep,
  type StudyStepKind,
} from "./session-timeline";

export {
  planSession,
  type SessionType,
  type StudyPlan,
  type PlannerContext,
} from "./session-planner";

export {
  suggestBreak,
  type BreakSignal,
  type BreakSuggestion,
} from "./session-breaks";

export {
  computeAdaptation,
  applyAdaptation,
  type AdaptationSignal,
  type AdaptationDelta,
} from "./session-adaptation";

export {
  routeForStep,
  type SessionRoute,
} from "./session-router";

export {
  StudySession,
  type StudySessionState,
  type StudySessionSnapshot,
  type StepOutcome,
} from "./session-state";

export {
  createSession,
  nextRoute,
  generateSummary,
  type StudySessionSummary,
  type SummaryContributions,
} from "./session-engine";

export {
  recordStudySession,
  listStudySessions,
  getStudySession,
  _resetStudyHistoryForTests,
  type StudyHistoryEntry,
} from "./session-history";
