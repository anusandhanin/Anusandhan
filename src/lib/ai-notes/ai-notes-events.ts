/**
 * AI Notes — event helpers.
 *
 * Publishes AI-notes lifecycle events onto the shared workflow event bus
 * so Analytics / Observability / KG / Mission consumers react. Fire-and-
 * forget; never throws. Reuses `eventBus` from Slice 2.5.
 */

import { eventBus, type EventRecord } from "@/lib/workflow";

export const AI_NOTE_EVENTS = {
  Requested:            "note.ai.requested",
  Started:              "note.ai.started",
  Completed:            "note.ai.completed",
  Cancelled:            "note.ai.cancelled",
  Failed:               "note.ai.failed",
  Generated:            "note.generated",
  Rewritten:            "note.rewritten",
  Expanded:             "note.expanded",
  Summarized:           "note.summarized",
  FlashcardsGenerated:  "note.flashcards.generated",
} as const;

export type AINoteEventName = (typeof AI_NOTE_EVENTS)[keyof typeof AI_NOTE_EVENTS];

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function publishAINoteEvent(input: {
  user_id: string;
  name: AINoteEventName;
  note_id?: string;
  correlation_id?: string;
  payload?: Record<string, unknown>;
}): void {
  const record: EventRecord = {
    id: genId("ain"),
    correlation_id: input.correlation_id ?? genId("cor"),
    timestamp: new Date().toISOString(),
    category: "notes",
    name: input.name,
    producer: "ai-notes",
    payload: { user_id: input.user_id, note_id: input.note_id, ...(input.payload ?? {}) },
    metadata: {},
    version: "1.0.0",
    status: "pending",
    priority: "normal",
    retry_count: 0,
  };
  void Promise.resolve().then(() => eventBus.publish(record).catch(() => {}));
}
