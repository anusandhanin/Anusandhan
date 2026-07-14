/**
 * Learning Memory adapter — bridges LearningObject/LearningEdge records
 * (chapter/note/quiz/etc.) to concepts. Existing learning-memory storage
 * is unchanged; this adapter merely registers concept links whenever a
 * concept-shaped learning object is observed.
 */

import type { LearningObject } from "@/lib/learning-memory/relationships";
import { registerConcept } from "../registry";
import { linkContent } from "../linking";
import type { ConceptLink } from "../types";
import { conceptIdFromTitle } from "../util";

const KIND_TO_CONTENT: Partial<Record<LearningObject["kind"], ConceptLink["contentType"]>> = {
  note: "note",
  flashcard: "flashcard",
  quiz: "quiz",
  quiz_question: "quiz_question",
  pyq: "pyq",
  weak_topic: "mistake",
  raman_conversation: "raman",
  pdf: "reader",
  pdf_section: "reader",
  pdf_highlight: "reader",
  mindmap: "mindmap",
  mindmap_node: "mindmap",
};

export function ingestLearningObject(obj: LearningObject) {
  if (obj.kind === "concept" || obj.kind === "chapter") {
    const concept = registerConcept({
      id: conceptIdFromTitle(obj.title),
      title: obj.title,
      subject: obj.subject ?? undefined,
      chapter: obj.chapter ?? undefined,
      sourceRefs: [{ system: "learning_memory", id: obj.id }],
      metadata: { learningMemoryKind: obj.kind, ...obj.metadata },
    });
    return concept;
  }
  const contentType = KIND_TO_CONTENT[obj.kind];
  if (!contentType) return undefined;
  const anchorTitle = obj.chapter ?? obj.subject ?? obj.title;
  if (!anchorTitle) return undefined;
  const conceptId = conceptIdFromTitle(anchorTitle);
  // Auto-register a lightweight concept placeholder — enriched later
  // when a KG adapter or manual registration provides more detail.
  registerConcept({
    id: conceptId,
    title: anchorTitle,
    subject: obj.subject ?? undefined,
    chapter: obj.chapter ?? undefined,
    sourceRefs: [{ system: "learning_memory", id: obj.id }],
  });
  linkContent({
    conceptId,
    contentType,
    contentId: obj.id,
    role: "primary",
    weight: 0.5,
    metadata: { externalId: obj.externalId },
  });
  return undefined;
}
