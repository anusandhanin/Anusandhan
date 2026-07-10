/**
 * Learning Memory — canonical types.
 *
 * Every artifact in Anusandhan (note, flashcard, quiz question, mind-map
 * node, PDF highlight, formula, definition, example, PYQ, Raman
 * conversation, weak topic, concept, chapter) is represented as a
 * `LearningObject` with a stable UUID. Relationships between objects are
 * typed, directional `LearningEdge`s.
 *
 * These types are shared between the repository (Supabase-backed) and the
 * UI adapters. Do NOT duplicate data models — this layer composes existing
 * tables via `external_id` references.
 */

export const LEARNING_OBJECT_KINDS = [
  "note", "flashcard", "flashcard_deck",
  "quiz", "quiz_question", "quiz_attempt",
  "mindmap", "mindmap_node",
  "pdf", "pdf_section", "pdf_highlight",
  "formula", "definition", "example", "pyq",
  "raman_conversation",
  "weak_topic", "concept", "chapter",
] as const;
export type LearningObjectKind = (typeof LEARNING_OBJECT_KINDS)[number];

export const RELATION_TYPES = [
  "generated_from", "references", "tests", "explains", "summarizes",
  "derived_from", "related_to", "appears_in",
] as const;
export type RelationType = (typeof RELATION_TYPES)[number];

export type LearningObject = {
  id: string;
  userId: string;
  kind: LearningObjectKind;
  externalId: string | null;
  title: string;
  subject: string | null;
  chapter: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type LearningEdge = {
  id: string;
  userId: string;
  sourceId: string;
  targetId: string;
  relationType: RelationType;
  metadata: Record<string, unknown>;
  createdAt: string;
};

/** Upsert key: identifies an object across sessions without needing its uuid. */
export type LearningObjectRef = {
  kind: LearningObjectKind;
  externalId: string;
  title: string;
  subject?: string | null;
  chapter?: string | null;
  metadata?: Record<string, unknown>;
};

/** Grouped bundle returned by `knowledge-links.getRelatedBundle`. */
export type RelatedBundle = {
  notes: LearningObject[];
  flashcards: LearningObject[];
  quizzes: LearningObject[];
  mindmapNodes: LearningObject[];
  pdfSections: LearningObject[];
  ramanConversations: LearningObject[];
  pyqs: LearningObject[];
  concepts: LearningObject[];
  other: LearningObject[];
};

export const EMPTY_BUNDLE: RelatedBundle = {
  notes: [], flashcards: [], quizzes: [], mindmapNodes: [],
  pdfSections: [], ramanConversations: [], pyqs: [], concepts: [], other: [],
};

export function bundleTotal(b: RelatedBundle): number {
  return b.notes.length + b.flashcards.length + b.quizzes.length
    + b.mindmapNodes.length + b.pdfSections.length + b.ramanConversations.length
    + b.pyqs.length + b.concepts.length + b.other.length;
}
