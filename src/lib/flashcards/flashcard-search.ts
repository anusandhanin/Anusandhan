/**
 * Flashcards — local search + filter.
 *
 * Simple substring / tag / concept search over the in-memory card list.
 * Universal search (Slice 4.4) can fuse these results with its own hits
 * — this module owns nothing global.
 */

import type { Flashcard, FlashcardStore } from "./flashcard-store";

export type FlashcardSearchQuery = {
  q?: string;
  tags?: string[];
  concept_ids?: string[];
  deck_id?: string;
  subject_id?: string;
  chapter_id?: string;
  types?: Flashcard["content"]["type"][];
  pinned?: boolean;
  archived?: boolean;
  limit?: number;
};

function contentText(c: Flashcard["content"]): string {
  switch (c.type) {
    case "basic":       return `${c.question} ${c.answer}`;
    case "definition":  return `${c.term} ${c.definition}`;
    case "formula":     return `${c.name} ${c.latex} ${c.variables ?? ""} ${c.use_case ?? ""}`;
    case "image":       return `${c.prompt} ${c.answer}`;
    case "diagram":     return `${c.prompt} ${c.labels.join(" ")}`;
    case "code":        return `${c.prompt} ${c.language} ${c.code}`;
    case "mcq":         return `${c.question} ${c.options.map(o => o.text).join(" ")}`;
    case "true-false":  return `${c.statement}`;
    case "cloze":       return `${c.text} ${c.blanks.join(" ")}`;
    case "fill-blanks": return `${c.prompt} ${c.answers.join(" ")}`;
    case "timeline":    return `${c.prompt} ${c.events.map(e => `${e.when} ${e.label}`).join(" ")}`;
    case "comparison":  return `${c.prompt} ${c.left} ${c.right} ${c.differences.join(" ")}`;
  }
}

export function searchFlashcards(store: FlashcardStore, q: FlashcardSearchQuery): Flashcard[] {
  const needle = q.q?.toLowerCase().trim();
  const cards = store.list({ include_archived: !!q.archived });
  const out = cards.filter(c => {
    if (typeof q.pinned === "boolean" && c.pinned !== q.pinned) return false;
    if (q.deck_id && c.deck_id !== q.deck_id) return false;
    if (q.subject_id && c.subject_id !== q.subject_id) return false;
    if (q.chapter_id && c.chapter_id !== q.chapter_id) return false;
    if (q.types && !q.types.includes(c.content.type)) return false;
    if (q.tags && !q.tags.every(t => c.tags.includes(t))) return false;
    if (q.concept_ids && !q.concept_ids.some(id => c.concept_ids.includes(id))) return false;
    if (needle) {
      const hay = `${contentText(c.content)} ${c.tags.join(" ")}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
  return q.limit ? out.slice(0, q.limit) : out;
}
