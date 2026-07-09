/**
 * AI Practice Engine — public surface (Slice 6.1).
 *
 * Additive. Reuses Reader Context, Reader Grounding, AI Orchestrator
 * (via injected generator), Workflow Event Bus. Never touches the
 * Knowledge Graph directly.
 */

export {
  buildPracticeContext,
  type PracticeContext,
  type PracticeSourceKind,
} from "./practice-context";

export {
  generateQuestions,
  configurePracticeAIGenerator,
  type PracticeQuestion,
  type QuestionType,
  type DifficultyLevel,
  type QuestionOption,
  type GenerateRequest,
  type AIQuestionGenerator,
} from "./practice-generator";

export {
  evaluateAnswer,
  type AnswerValue,
  type EvaluationResult,
} from "./practice-scoring";

export {
  PracticeSession,
  type SessionMode,
  type SessionConfig,
  type SessionSnapshot,
  type QuestionOutcome,
} from "./practice-session";

export {
  adaptDifficulty,
  estimateDifficulty,
} from "./practice-engine";

export {
  recordSession,
  listSessions,
  getSession,
  _resetHistoryForTests,
  type HistoryEntry,
} from "./practice-history";

export {
  recommendNext,
  type PracticeRecommendation,
  type RecommendationKind,
} from "./practice-recommendations";

export {
  PRACTICE_EVENTS,
  publishPracticeEvent,
  type PracticeEventName,
} from "./practice-events";
