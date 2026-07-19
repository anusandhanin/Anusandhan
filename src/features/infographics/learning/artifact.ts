/**
 * Learning Artifact — canonical metadata that turns an infographic into a
 * first-class learning object shared across Notes, Flashcards, Quizzes,
 * Mind Maps, Reader, Learning Memory, Study Planner, Mock Tests and Raman.
 *
 * This module owns TYPES + pure helpers. It has no UI and no imports from
 * the editor package, so any surface (route, server fn, worker) can consume
 * it without pulling the editor bundle.
 */

import type {
  DesignTheme,
  PaletteId,
  PaperSize,
  VisualType,
} from "../types";

// ────────────────────────────────────────────────────────────────────────────
// Cross-surface identity
// ────────────────────────────────────────────────────────────────────────────

export type LearningResourceKind =
  | "note"
  | "flashcard-deck"
  | "flashcard"
  | "quiz"
  | "quiz-attempt"
  | "mind-map"
  | "reader-doc"
  | "reader-section"
  | "pyq"
  | "mock-test"
  | "study-plan-item"
  | "concept";

export interface LearningResourceRef {
  kind: LearningResourceKind;
  id: string;
  /** Display label — cached from the source at link time. */
  title?: string;
  /** Origin of the link ("auto" from AI graph, "manual" from user action). */
  origin?: "auto" | "manual" | "generated";
  /** 0-1 confidence when origin === "auto". */
  score?: number;
}

export interface KnowledgeNodeRef {
  /** Learning Memory concept id. */
  conceptId: string;
  label: string;
  /** Role of the concept inside this infographic. */
  role: "main" | "sub" | "prerequisite" | "related";
  weight?: number;
}

// ────────────────────────────────────────────────────────────────────────────
// Mastery / revision snapshot (stored alongside the artifact, updated by
// the spaced-repetition engine — this file just defines the shape).
// ────────────────────────────────────────────────────────────────────────────

export type RevisionStatus =
  | "new"
  | "review-today"
  | "forgotten"
  | "weak"
  | "practicing"
  | "almost-mastered"
  | "mastered";

export interface MasterySnapshot {
  /** 0-1. Rolled up from concept mastery of `knowledgeNodes`. */
  score: number;
  confidence: number;
  quizAccuracy?: number;
  flashcardRetention?: number;
  status: RevisionStatus;
  lastReviewedAt?: string;
  nextReviewAt?: string;
  timesOpened: number;
  studyDurationSec: number;
  revisionCount: number;
}

// ────────────────────────────────────────────────────────────────────────────
// The artifact
// ────────────────────────────────────────────────────────────────────────────

export interface InfographicArtifact {
  id: string;
  title: string;
  subject?: string;
  chapter?: string;
  exam?: string;
  topics: string[];
  concepts: string[];
  difficulty?: "easy" | "medium" | "hard";
  language?: string;

  visualType: VisualType;
  theme: DesignTheme;
  palette: PaletteId;
  layout?: string;
  paper?: PaperSize;

  estimatedStudyTimeMin?: number;

  mastery: MasterySnapshot;
  revisionStatus: RevisionStatus;

  createdByAI: boolean;
  createdAt: string;
  lastEditedAt: string;
  version: number;

  linkedResources: LearningResourceRef[];
  knowledgeNodes: KnowledgeNodeRef[];

  /** Free-form tags for search / collections. */
  tags?: string[];
  /** Library affordances. */
  favorite?: boolean;
  pinned?: boolean;
  archived?: boolean;
  folderId?: string;
  collectionIds?: string[];
}

// ────────────────────────────────────────────────────────────────────────────
// Pure helpers
// ────────────────────────────────────────────────────────────────────────────

export const EMPTY_MASTERY: MasterySnapshot = {
  score: 0,
  confidence: 0,
  status: "new",
  timesOpened: 0,
  studyDurationSec: 0,
  revisionCount: 0,
};

export function createArtifact(
  input: Pick<InfographicArtifact, "id" | "title" | "visualType" | "theme" | "palette"> &
    Partial<InfographicArtifact>,
): InfographicArtifact {
  const now = new Date().toISOString();
  return {
    topics: [],
    concepts: [],
    createdByAI: true,
    createdAt: now,
    lastEditedAt: now,
    version: 1,
    linkedResources: [],
    knowledgeNodes: [],
    mastery: EMPTY_MASTERY,
    revisionStatus: "new",
    ...input,
  };
}

export function linkResource(
  artifact: InfographicArtifact,
  ref: LearningResourceRef,
): InfographicArtifact {
  const exists = artifact.linkedResources.some(
    (r) => r.kind === ref.kind && r.id === ref.id,
  );
  if (exists) return artifact;
  return {
    ...artifact,
    linkedResources: [...artifact.linkedResources, ref],
    lastEditedAt: new Date().toISOString(),
  };
}

export function unlinkResource(
  artifact: InfographicArtifact,
  kind: LearningResourceKind,
  id: string,
): InfographicArtifact {
  return {
    ...artifact,
    linkedResources: artifact.linkedResources.filter(
      (r) => !(r.kind === kind && r.id === id),
    ),
    lastEditedAt: new Date().toISOString(),
  };
}

export function resourcesByKind(
  artifact: InfographicArtifact,
  kind: LearningResourceKind,
): LearningResourceRef[] {
  return artifact.linkedResources.filter((r) => r.kind === kind);
}
