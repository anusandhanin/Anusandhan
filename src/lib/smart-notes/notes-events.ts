/**
 * Smart Notes — event helpers.
 *
 * Publishes note lifecycle events onto the shared workflow event bus.
 * The Knowledge Graph consumer subscribes to `note.created` /
 * `note.updated` — Smart Notes never writes to the KG directly.
 */

import { eventBus, type EventRecord } from "@/lib/workflow";

export const NOTE_EVENTS = {
  Created:   "note.created",
  Opened:    "note.opened",
  Closed:    "note.closed",
  Saved:     "note.saved",
  Updated:   "note.updated",
  Deleted:   "note.deleted",
  Pinned:    "note.pinned",
  Unpinned:  "note.unpinned",
  Autosaved: "note.autosaved",
} as const;

export type NoteEventName = (typeof NOTE_EVENTS)[keyof typeof NOTE_EVENTS];

function genId(p: string) {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function publishNoteEvent(input: {
  user_id: string;
  name: NoteEventName;
  note_id: string;
  correlation_id?: string;
  payload?: Record<string, unknown>;
}): void {
  const record: EventRecord = {
    id: genId("nt"),
    correlation_id: input.correlation_id ?? genId("cor"),
    timestamp: new Date().toISOString(),
    category: "notes",
    name: input.name,
    producer: "smart-notes",
    payload: { note_id: input.note_id, user_id: input.user_id, ...(input.payload ?? {}) },
    metadata: {},
    version: "1.0.0",
    status: "pending",
    priority: "normal",
    retry_count: 0,
  };
  void Promise.resolve().then(() => eventBus.publish(record).catch(() => {}));
}
