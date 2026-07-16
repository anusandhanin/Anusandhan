/**
 * RC6 — Unified Learning Intelligence: shared types.
 *
 * The RC6 layer is a thin, deterministic facade that composes the
 * existing Unified Learning Knowledge Layer (ULKL), Learning
 * Intelligence Engine (LIE), Learning Journeys (ALJE), Raman
 * Everywhere and RC5 trust modules into a single mental model:
 *
 *   one graph → one mastery → one session → one timeline → one
 *   continue → one search → one readiness signal.
 *
 * It NEVER duplicates storage. Every function here is a pure read /
 * merge over signals supplied by the caller (which typically come
 * from the same underlying stores those subsystems already use).
 */

export type ConceptRef = { id: string; title: string };

export type GraphNodeKind =
  | "exam" | "subject" | "chapter" | "concept" | "formula"
  | "pyq" | "mock" | "flashcard" | "note" | "upload"
  | "conversation" | "weak_area" | "goal";

export type GraphEdgeKind =
  | "teaches" | "revises" | "appears_in"
  | "misunderstood_by" | "improves" | "generated_from"
  | "related_to";

export type GraphNode = {
  id: string;
  kind: GraphNodeKind;
  title: string;
  conceptId?: string;      // canonical concept anchor (ULKL)
  metadata?: Record<string, unknown>;
};

export type GraphEdge = {
  from: string;
  to: string;
  kind: GraphEdgeKind;
  weight?: number;         // 0..1
  metadata?: Record<string, unknown>;
};

export type UnifiedGraphSnapshot = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  generatedAt: string;
};

export type MasterySignals = {
  conceptId: string;
  reading?: number;         // 0..1 coverage
  quizAccuracy?: number;    // 0..1
  flashcardRecall?: number; // 0..1
  pyqAccuracy?: number;     // 0..1
  mockAccuracy?: number;    // 0..1
  revisionRecencyDays?: number;
  confidence?: number;      // 0..1 self-reported
  spacedRepetitionScore?: number; // 0..1 scheduler health
};

export type MasteryContribution = {
  key: keyof Omit<MasterySignals, "conceptId">;
  label: string;
  weight: number;
  value: number;            // 0..1 normalized
  contribution: number;     // weight * value
  direction: "positive" | "negative" | "neutral";
  reason: string;
};

export type UnifiedMastery = {
  conceptId: string;
  score: number;            // 0..100
  band: "beginner" | "developing" | "proficient" | "strong" | "mastered";
  contributions: MasteryContribution[];
  updatedAt: string;
};

export type ReadinessBand =
  | "ready" | "nearly-ready" | "needs-revision" | "high-risk";

export type ReadinessSignals = MasterySignals & {
  retention?: number;       // 0..1
  practiceVolume?: number;  // 0..1 relative to expected
};

export type ReadinessEstimate = {
  conceptId: string;
  band: ReadinessBand;
  score: number;            // 0..100
  reasons: string[];
  suggestedAction?: string;
  updatedAt: string;
};

export type SessionActivityKind =
  | "read" | "ask_raman" | "generate_notes"
  | "review_flashcards" | "solve_quiz" | "attempt_pyqs"
  | "review_mistakes" | "attempt_mock" | "plan" | "reflect";

export type SessionActivity = {
  id: string;
  kind: SessionActivityKind;
  title: string;
  conceptIds?: string[];
  startedAt: string;
  endedAt?: string;
  outcome?: "completed" | "abandoned" | "in_progress";
  metadata?: Record<string, unknown>;
};

export type UnifiedSession = {
  id: string;
  userId: string;
  startedAt: string;
  updatedAt: string;
  activities: SessionActivity[];
  primaryConceptIds: string[];
  status: "active" | "paused" | "completed";
};

export type TimelineEntryKind =
  | "upload" | "flashcards_generated" | "pyqs_solved"
  | "mastery_improved" | "mock_completed" | "revision_done"
  | "note_created" | "raman_conversation" | "quiz_completed"
  | "achievement";

export type TimelineEntry = {
  id: string;
  at: string;
  kind: TimelineEntryKind;
  title: string;
  detail?: string;
  conceptIds?: string[];
  cta?: { label: string; to: string };
};

export type ContinueTarget = {
  id: string;
  label: string;
  to: string;
  reason: string;
  priority: number;         // 0..1
  source:
    | "session" | "mock" | "revision" | "quiz"
    | "reader" | "raman" | "planner";
};

export type UnifiedSearchDoc = {
  id: string;
  kind:
    | "chapter" | "note" | "flashcard" | "quiz"
    | "pyq" | "mock_question" | "raman_conversation"
    | "upload" | "planner_task" | "concept";
  title: string;
  snippet?: string;
  conceptIds?: string[];
  to?: string;
  updatedAt?: string;
};

export type UnifiedSearchResult = {
  query: string;
  hits: Array<UnifiedSearchDoc & { score: number; reason: string }>;
};
