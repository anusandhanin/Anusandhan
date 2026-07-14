/**
 * Unified Learning Knowledge Layer — canonical types.
 *
 * Concepts are the atomic unit of learning. Every capability (Reader,
 * Notes, Quiz, Flashcards, Mock Tests, Mistake Book, Planner, Raman,
 * Journeys, ...) ultimately references a Concept.
 *
 * This module DOES NOT replace the existing Knowledge Graph, Concept
 * Pages, Learning Memory, or embeddings. It wraps them behind one
 * canonical model so consumers stop hardcoding capability-specific shapes.
 */

export type ConceptId = string;

export type ConceptDifficulty = "intro" | "easy" | "medium" | "hard" | "expert";

export type ConceptRelationType =
  | "prerequisite"
  | "depends_on"
  | "explains"
  | "derived_from"
  | "generalizes"
  | "specializes"
  | "confused_with"
  | "formula_for"
  | "application_of"
  | "opposite_of"
  | "parent_topic"
  | "child_topic"
  | "appears_together"
  | "exam_cluster"
  | "related_to";

export interface ConceptRelationship {
  from: ConceptId;
  to: ConceptId;
  type: ConceptRelationType;
  weight?: number;
  metadata?: Record<string, unknown>;
}

export interface ConceptExamRelevance {
  exam: string;
  weight: number; // 0..1
  frequency?: number;
  lastAppearedYear?: number;
}

/** Canonical concept — one entry per idea across the whole platform. */
export interface Concept {
  id: ConceptId;
  title: string;
  slug: string;
  aliases: string[];
  summary?: string;
  explanation?: string;
  difficulty?: ConceptDifficulty;
  prerequisites: ConceptId[];
  learningOutcomes: string[];
  commonMisconceptions: string[];
  examples: string[];
  applications: string[];
  formulae: string[];
  units: string[];
  keywords: string[];
  examRelevance: ConceptExamRelevance[];
  revisionPriority?: number; // 0..1
  dependencies: ConceptId[];
  relatedConcepts: ConceptId[];
  subject?: string;
  chapter?: string;
  topic?: string;
  /** Provenance — id of the underlying KG entity/concept row if any. */
  sourceRefs: Array<{ system: "kg" | "concept_memory" | "learning_memory" | "external"; id: string }>;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

/** Evidence accumulated for a concept, sourced from existing signals. */
export interface ConceptEvidence {
  conceptId: ConceptId;
  userId: string;
  readingSeconds: number;
  quizAccuracy?: number;
  mockAccuracy?: number;
  flashcardReviews: number;
  revisionCount: number;
  mistakes: number;
  hintsUsed: number;
  questionsAttempted: number;
  ramanTurns: number;
  plannerSessions: number;
  journeyParticipations: number;
  lastSignalAt?: string;
}

/** Per-user, per-concept canonical state. */
export interface ConceptState {
  conceptId: ConceptId;
  userId: string;
  mastery: number;      // 0..1
  confidence: number;   // 0..1
  retention: number;    // 0..1
  momentum: number;     // -1..1
  revisionStatus: "fresh" | "due" | "overdue" | "mastered";
  practiceStatus: "untouched" | "in_progress" | "reviewed" | "mastered";
  learningPriority: number; // 0..1
  lastReviewedAt?: string;
  nextReviewAt?: string;
  updatedAt: string;
}

/** Reference from any content asset back to concepts. */
export interface ConceptLink {
  conceptId: ConceptId;
  contentType:
    | "reader"
    | "note"
    | "flashcard"
    | "quiz"
    | "quiz_question"
    | "mock"
    | "mock_question"
    | "pyq"
    | "mistake"
    | "mindmap"
    | "raman"
    | "planner"
    | "journey"
    | "external";
  contentId: string;
  role: "primary" | "secondary" | "prerequisite" | "outcome";
  weight?: number;
  metadata?: Record<string, unknown>;
}

/** Question-level concept mapping. */
export interface QuestionConceptMap {
  questionId: string;
  questionKind: "quiz" | "mock" | "pyq" | "practice" | "assignment";
  primary: ConceptId[];
  secondary: ConceptId[];
  difficulty?: ConceptDifficulty;
  learningOutcome?: string;
  bloomLevel?: "remember" | "understand" | "apply" | "analyze" | "evaluate" | "create";
  examWeight?: number;
}
