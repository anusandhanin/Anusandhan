/**
 * Flashcards — review session façade.
 *
 * Builds the review queue from a store, records the outcome of a rating,
 * and publishes `flashcard.reviewed` / `flashcard.mastered`. Pure
 * coordinator over `FlashcardStore` + `scheduleNext`.
 */

import { publishFlashcardEvent, FLASHCARD_EVENTS } from "./flashcard-events";
import { scheduleNext, isDue, type Confidence } from "./flashcard-scheduler";
import type { Flashcard, FlashcardStore } from "./flashcard-store";

export type QueueFilter = {
  deck_id?: string;
  subject_id?: string;
  chapter_id?: string;
  tags?: string[];
  concept_ids?: string[];
  types?: Flashcard["content"]["type"][];
  include_new?: boolean;   // include cards never reviewed
  limit?: number;
};

function matches(c: Flashcard, f: QueueFilter): boolean {
  if (f.deck_id && c.deck_id !== f.deck_id) return false;
  if (f.subject_id && c.subject_id !== f.subject_id) return false;
  if (f.chapter_id && c.chapter_id !== f.chapter_id) return false;
  if (f.tags && !f.tags.every(t => c.tags.includes(t))) return false;
  if (f.concept_ids && !f.concept_ids.some(id => c.concept_ids.includes(id))) return false;
  if (f.types && !f.types.includes(c.content.type)) return false;
  return true;
}

export function buildReviewQueue(store: FlashcardStore, filter: QueueFilter = {}): Flashcard[] {
  const now = Date.now();
  const cards = store.list().filter(c => !c.archived && matches(c, filter));
  const queue = cards.filter(c => isDue(c.review, now) || (filter.include_new && !c.review.last_reviewed_at));
  const priority = (c: Flashcard) => (c.priority === "high" ? 0 : c.priority === "low" ? 2 : 1);
  queue.sort((a, b) => priority(a) - priority(b) || a.review.due_at.localeCompare(b.review.due_at));
  return filter.limit ? queue.slice(0, filter.limit) : queue;
}

export function reviewCard(input: {
  store: FlashcardStore;
  card_id: string;
  confidence: Confidence;
  correlation_id?: string;
}): Flashcard | null {
  const card = input.store.get(input.card_id);
  if (!card) return null;
  const { next, interval_days, became_mastered, lapsed } =
    scheduleNext(card.review, input.confidence);
  const updated = input.store.update(input.card_id, { review: next });
  if (!updated) return null;

  publishFlashcardEvent({
    user_id: card.user_id,
    name: FLASHCARD_EVENTS.Reviewed,
    correlation_id: input.correlation_id,
    payload: {
      card_id: card.id,
      confidence: input.confidence,
      interval_days,
      lapsed,
      concept_ids: card.concept_ids,
    },
  });
  if (became_mastered) {
    publishFlashcardEvent({
      user_id: card.user_id,
      name: FLASHCARD_EVENTS.Mastered,
      correlation_id: input.correlation_id,
      payload: { card_id: card.id, concept_ids: card.concept_ids },
    });
  }
  return updated;
}

export type CardBucket = "today" | "due" | "recent" | "difficult" | "mastered";

export function bucketize(store: FlashcardStore): Record<CardBucket, Flashcard[]> {
  const now = Date.now();
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const cards = store.list();
  return {
    today: cards.filter(c => !c.archived && Date.parse(c.review.due_at) <= now + 86_400_000 && Date.parse(c.review.due_at) >= todayStart.getTime()),
    due: cards.filter(c => !c.archived && isDue(c.review, now)),
    recent: cards.filter(c => !c.archived && c.review.last_reviewed_at
      && now - Date.parse(c.review.last_reviewed_at) <= 3 * 86_400_000),
    difficult: cards.filter(c => !c.archived && (c.review.lapses >= 3 || c.review.ease < 1.8)),
    mastered: cards.filter(c => c.review.mastered && !c.archived),
  };
}
