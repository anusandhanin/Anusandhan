/**
 * Struggle detector — three "Again" ratings on the same concept in one
 * session triggers a Raman intervention. The UI reads `signal()` after
 * each rating and, when non-null, offers the student a way out
 * (memory trick, simpler explanation, learn first, practise 3 Qs).
 */

import type { Flashcard, Confidence } from "..";

export type StruggleSignal = {
  conceptKey: string;
  cardId: string;
  count: number;
};

export class StruggleTracker {
  private counts = new Map<string, number>();
  private triggered = new Set<string>();

  reset(): void {
    this.counts.clear();
    this.triggered.clear();
  }

  /** Returns a signal when the concept has just crossed the 3-Again threshold. */
  record(card: Flashcard, confidence: Confidence): StruggleSignal | null {
    const key = conceptKey(card);
    if (confidence !== "again") {
      // A better rating resets progress toward the intervention.
      this.counts.set(key, 0);
      return null;
    }
    const next = (this.counts.get(key) ?? 0) + 1;
    this.counts.set(key, next);
    if (next >= 3 && !this.triggered.has(key)) {
      this.triggered.add(key);
      return { conceptKey: key, cardId: card.id, count: next };
    }
    return null;
  }

  acknowledge(conceptKey: string): void {
    this.counts.set(conceptKey, 0);
  }
}

function conceptKey(card: Flashcard): string {
  if (card.concept_ids.length) return card.concept_ids[0];
  return card.topic ?? card.chapter_id ?? card.subject_id ?? card.id;
}
