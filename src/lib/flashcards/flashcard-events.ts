/**
 * Flashcards — event helpers.
 *
 * Publishes flashcard lifecycle events onto the shared workflow event bus.
 * KG / analytics consumers subscribe; this module never writes to storage
 * directly.
 */

import { eventBus, type EventRecord } from "@/lib/workflow";

export const FLASHCARD_EVENTS = {
  Created:   "flashcard.created",
  Updated:   "flashcard.updated",
  Reviewed:  "flashcard.reviewed",
  Mastered:  "flashcard.mastered",
  Archived:  "flashcard.archived",
  Generated: "flashcard.generated",
} as const;

export type FlashcardEventName =
  (typeof FLASHCARD_EVENTS)[keyof typeof FLASHCARD_EVENTS];

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function publishFlashcardEvent(input: {
  user_id: string;
  name: FlashcardEventName;
  correlation_id?: string;
  payload?: Record<string, unknown>;
}): void {
  const record: EventRecord = {
    id: genId("fc"),
    correlation_id: input.correlation_id ?? genId("cor"),
    timestamp: new Date().toISOString(),
    category: "flashcards",
    name: input.name,
    producer: "flashcards",
    payload: { user_id: input.user_id, ...(input.payload ?? {}) },
    metadata: {},
    version: "1.0.0",
    status: "pending",
    priority: "normal",
    retry_count: 0,
  };
  void Promise.resolve().then(() => eventBus.publish(record).catch(() => {}));
}
