/**
 * Related-cards lookup — surfaces sibling concepts on the back face so
 * learning feels connected instead of isolated.
 */

import type { Flashcard } from "../flashcard-store";
import { cardTitle } from "@/components/flashcards/canonical/content";

export function findRelated(all: Flashcard[], current: Flashcard, limit = 3): Flashcard[] {
  const currentTags = new Set(current.tags.map((t) => t.toLowerCase()));
  const currentConcepts = new Set(current.concept_ids);

  const scored = all
    .filter((c) => c.id !== current.id && !c.archived)
    .map((c) => {
      let score = 0;
      if (c.chapter_id && c.chapter_id === current.chapter_id) score += 3;
      if (c.topic && c.topic === current.topic) score += 3;
      if (c.subject_id && c.subject_id === current.subject_id) score += 1;
      for (const cid of c.concept_ids) if (currentConcepts.has(cid)) score += 2;
      for (const t of c.tags) if (currentTags.has(t.toLowerCase())) score += 1;
      return { card: c, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const seenTitles = new Set<string>([cardTitle(current).toLowerCase()]);
  const out: Flashcard[] = [];
  for (const { card } of scored) {
    const t = cardTitle(card).toLowerCase();
    if (seenTitles.has(t)) continue;
    seenTitles.add(t);
    out.push(card);
    if (out.length >= limit) break;
  }
  return out;
}
