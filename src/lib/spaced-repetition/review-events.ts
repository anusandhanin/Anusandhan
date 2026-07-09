/**
 * Spaced Repetition — event helpers.
 *
 * Publishes review + mastery events onto the shared workflow event bus.
 * KG / analytics consumers subscribe and own persistence.
 */

import { eventBus, type EventRecord } from "@/lib/workflow";

export const REVIEW_EVENTS = {
  Started:        "review.started",
  Completed:      "review.completed",
  CardReviewed:   "card.reviewed",
  CardFailed:     "card.failed",
  CardMastered:   "card.mastered",
  MasteryUpdated: "mastery.updated",
  QueueGenerated: "review.queue.generated",
} as const;

export type ReviewEventName =
  (typeof REVIEW_EVENTS)[keyof typeof REVIEW_EVENTS];

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function publishReviewEvent(input: {
  user_id: string;
  name: ReviewEventName;
  correlation_id?: string;
  payload?: Record<string, unknown>;
}): void {
  const record: EventRecord = {
    id: genId("srs"),
    correlation_id: input.correlation_id ?? genId("cor"),
    timestamp: new Date().toISOString(),
    category: "spaced-repetition",
    name: input.name,
    producer: "spaced-repetition",
    payload: { user_id: input.user_id, ...(input.payload ?? {}) },
    metadata: {},
    version: "1.0.0",
    status: "pending",
    priority: "normal",
    retry_count: 0,
  };
  void Promise.resolve().then(() => eventBus.publish(record).catch(() => {}));
}
