/**
 * Universal Learning Object — shared frontend model.
 *
 * A Learning Object is the SAME underlying concept expressed in many
 * representations (note, flashcards, quiz, mind map, infographic,
 * practice, formula sheet, revision, PYQ, Raman conversation).
 *
 * This module is purely additive:
 *  - no schema migrations
 *  - no changes to existing tables
 *  - existing features keep their own storage
 *
 * Adapters project the existing rows into this shared shape.
 */

export type RepresentationKind =
  | "note"
  | "flashcards"
  | "quiz"
  | "mindmap"
  | "infographic"
  | "practice"
  | "formula"
  | "revision"
  | "pyq"
  | "raman";

export type RepresentationStatus = "ready" | "partial" | "missing";

export interface Representation {
  kind: RepresentationKind;
  status: RepresentationStatus;
  /** Route the student should be sent to for this representation. */
  href?: string;
  /** How many items of this kind exist (cards, questions, etc.). */
  count?: number;
  /** Optional label override; defaults come from the registry. */
  label?: string;
  /** Free-form metadata that adapters may attach. */
  meta?: Record<string, unknown>;
}

export interface LearningObjectActivity {
  last_opened_at?: string | null;
  last_reviewed_at?: string | null;
  updated_at?: string | null;
}

export interface LearningObjectAnalytics {
  reads?: number;
  reviews?: number;
  quiz_attempts?: number;
  practice_attempts?: number;
}

export interface LearningObject {
  /** Stable identity — for the note-anchored MVP this is the note id. */
  id: string;
  title: string;
  subject: string | null;
  chapter: string | null;
  concepts: string[];
  mastery: number;
  confidence: number;
  difficulty: "easy" | "medium" | "hard";
  representations: Representation[];
  activity: LearningObjectActivity;
  analytics: LearningObjectAnalytics;
  /**
   * Cross-surface navigation context — where the student came from.
   * Populated by `LearningObjectProvider`; adapters ignore it.
   */
  origin?: LearningObjectOrigin;
}

export interface LearningObjectOrigin {
  from: RepresentationKind | "search" | "notebook" | "raman" | "reader" | "mock";
  href?: string;
  label?: string;
}
