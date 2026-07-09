/**
 * Practice Context Builder.
 *
 * Assembles the context needed to generate grounded practice questions.
 * Reuses Reader Context + optional Grounding Package; never duplicates
 * retrieval or KG traversal.
 */

import type { ReaderContext } from "@/lib/reader-ai/reader-ai-types";

export type PracticeSourceKind =
  | "current_chapter" | "selected_paragraph" | "reader_context"
  | "current_notes"   | "knowledge_graph"    | "flashcards"
  | "revision_sheets" | "weak_concepts"      | "previous_mistakes"
  | "pyqs"            | "mock_tests";

export type PracticeContext = {
  user_id: string;
  correlation_id: string;
  note_id?: string;
  chapter_id?: string | null;
  topic?: string;
  subject?: string | null;
  exam?: string | null;
  selection?: { quote?: string; paragraph_index?: number | null };
  concept_ids: string[];
  weak_topics: string[];
  recent_mistakes: string[];
  sources: PracticeSourceKind[];
  grounding_ref?: string;
};

export function buildPracticeContext(input: {
  reader?: ReaderContext;
  user_id?: string;
  sources?: PracticeSourceKind[];
  grounding_ref?: string;
}): PracticeContext {
  const r = input.reader;
  const sources = input.sources ?? (r
    ? ["reader_context", "current_chapter", "knowledge_graph"]
    : ["knowledge_graph"]);
  return {
    user_id: input.user_id ?? r?.student.user_id ?? "anonymous",
    correlation_id: r?.workflow.correlation_id
      ?? `prc_ctx_${Date.now().toString(36)}`,
    note_id: r?.note.id,
    chapter_id: r?.position.chapter_id ?? r?.note.chapter ?? null,
    topic: r?.note.topic ?? r?.note.title,
    subject: r?.student.subject ?? null,
    exam: r?.student.exam ?? null,
    selection: r?.selection
      ? { quote: r.selection.quote, paragraph_index: r.position.paragraph_index }
      : undefined,
    concept_ids: (r?.knowledge_graph.concepts ?? [])
      .map((c) => c.id)
      .filter((id): id is string => typeof id === "string"),
    weak_topics: r?.mastery.weak_topics ?? [],
    recent_mistakes: r?.mastery.recent_mistakes ?? [],
    sources,
    grounding_ref: input.grounding_ref,
  };
}
