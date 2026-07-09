/**
 * Intelligent Revision Engine — public surface (Slice 7.1).
 *
 * Additive. Reuses (via injection) Flashcards, Practice Engine, Review
 * Engine, Knowledge Graph, Daily Mission, AI Orchestrator, and the
 * shared Workflow Event Bus. Never modifies the Knowledge Graph directly.
 */

export {
  REVISION_EVENTS,
  publishRevisionEvent,
  type RevisionEventName,
} from "./revision-events";

export {
  scorePriority,
  rankCandidates,
  forgettingScore,
  type PrioritySignals,
  type RevisionSourceKind,
  type ScoredCandidate,
} from "./revision-priority";

export {
  buildPlan,
  adjustForExamCountdown,
  type RevisionMode,
  type RevisionItem,
  type RevisionItemKind,
  type RevisionPlan,
  type PlanCandidate,
} from "./revision-planner";

export {
  generatePlan,
  generateArtifacts,
  configureRevisionAIGenerator,
  configureRevisionCandidateProvider,
  type RevisionArtifact,
  type RevisionArtifactKind,
  type ArtifactRequest,
  type AIRevisionGenerator,
  type CandidateProvider,
} from "./revision-engine";

export {
  RevisionSession,
  type RevisionSessionSnapshot,
  type ItemReviewResult,
  type SessionState,
} from "./revision-sessions";

export {
  recordRevisionSession,
  listRevisionSessions,
  getRevisionSession,
  _resetRevisionHistoryForTests,
  type RevisionHistoryEntry,
} from "./revision-history";

export {
  computeAnalytics,
  type RevisionAnalytics,
} from "./revision-analytics";

export {
  recommendRevision,
  type RevisionRecommendation,
  type RevisionRecommendationKind,
} from "./revision-recommendations";
