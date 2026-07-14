/**
 * Content ↔ Concept linking. Every capability (Reader, Notes, Quiz,
 * Flashcards, Mock, PYQ, Mistake Book, Raman, Journey, Planner, ...)
 * registers its content against concepts here so downstream code can go
 * from a concept → all touching content and back.
 *
 * This is a projection layer, not a source of truth: the underlying
 * content still lives in its owning table (ai_notes, ai_flashcards,
 * mock_blueprints, pyq_questions, ...). We store the link only.
 */

import type { ConceptId, ConceptLink, QuestionConceptMap } from "./types";

const links: ConceptLink[] = [];
const questionMaps = new Map<string, QuestionConceptMap>();

export function linkContent(link: ConceptLink): void {
  const existing = links.find(
    (l) => l.conceptId === link.conceptId && l.contentType === link.contentType && l.contentId === link.contentId,
  );
  if (existing) {
    existing.role = link.role;
    existing.weight = Math.max(existing.weight ?? 0, link.weight ?? 0);
    existing.metadata = { ...(existing.metadata ?? {}), ...(link.metadata ?? {}) };
    return;
  }
  links.push({ role: "primary", weight: 0.5, ...link });
}

export function conceptsForContent(contentType: ConceptLink["contentType"], contentId: string): ConceptLink[] {
  return links.filter((l) => l.contentType === contentType && l.contentId === contentId);
}

export function contentForConcept(conceptId: ConceptId, contentType?: ConceptLink["contentType"]): ConceptLink[] {
  return links.filter((l) => l.conceptId === conceptId && (!contentType || l.contentType === contentType));
}

export function mapQuestionToConcepts(map: QuestionConceptMap): void {
  const key = `${map.questionKind}::${map.questionId}`;
  const prev = questionMaps.get(key);
  const merged: QuestionConceptMap = prev
    ? {
        ...prev,
        ...map,
        primary: Array.from(new Set([...prev.primary, ...map.primary])),
        secondary: Array.from(new Set([...prev.secondary, ...map.secondary])),
      }
    : map;
  questionMaps.set(key, merged);
  for (const c of merged.primary) linkContent({ conceptId: c, contentType: map.questionKind === "quiz" ? "quiz_question" : map.questionKind === "mock" ? "mock_question" : map.questionKind === "pyq" ? "pyq" : "quiz_question", contentId: map.questionId, role: "primary", weight: 0.9 });
  for (const c of merged.secondary) linkContent({ conceptId: c, contentType: map.questionKind === "quiz" ? "quiz_question" : map.questionKind === "mock" ? "mock_question" : map.questionKind === "pyq" ? "pyq" : "quiz_question", contentId: map.questionId, role: "secondary", weight: 0.5 });
}

export function getQuestionMap(questionKind: QuestionConceptMap["questionKind"], questionId: string): QuestionConceptMap | undefined {
  return questionMaps.get(`${questionKind}::${questionId}`);
}

export function allLinks(): ConceptLink[] {
  return [...links];
}

export function _resetLinkingForTests() {
  links.length = 0;
  questionMaps.clear();
}
