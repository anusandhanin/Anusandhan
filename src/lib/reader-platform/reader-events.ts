/**
 * Reader Event Publisher.
 *
 * The Reader calls `publishReaderPlatformEvent(...)` — nothing else.
 * The publisher wraps the shared workflow event bus so downstream
 * consumers stay decoupled. Publication is fire-and-forget so the UI
 * is never blocked on a consumer.
 */

import { eventBus } from "@/lib/workflow";
import type { EventRecord } from "@/lib/workflow";
import {
  READER_EVENT_CATEGORY,
  type ReaderEventEnvelope,
  type ReaderEventName,
  type ReaderEventPayload,
} from "./reader-event-types";

function genId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function detectDevice(): ReaderEventPayload["device"] {
  if (typeof window === "undefined") return undefined;
  const w = window.innerWidth;
  if (w < 640) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}

export type PublishReaderEventInput = {
  user_id: string;
  name: ReaderEventName;
  payload?: ReaderEventPayload;
  correlation_id?: string;
  workflow_id?: string;
  metadata?: Record<string, unknown>;
};

/**
 * Publishes a Reader event onto the platform event bus.
 * Never throws — swallows consumer errors to keep the Reader responsive.
 */
export async function publishReaderPlatformEvent(
  input: PublishReaderEventInput,
): Promise<ReaderEventEnvelope> {
  const envelope: ReaderEventEnvelope = {
    event_id: genId("re"),
    workflow_id: input.workflow_id,
    correlation_id: input.correlation_id ?? genId("cor"),
    user_id: input.user_id,
    name: input.name,
    timestamp: new Date().toISOString(),
    payload: {
      device: detectDevice(),
      platform: "web",
      ...(input.payload ?? {}),
    },
    metadata: input.metadata ?? {},
  };

  const record: EventRecord = {
    id: envelope.event_id,
    correlation_id: envelope.correlation_id,
    workflow_id: envelope.workflow_id,
    timestamp: envelope.timestamp,
    category: READER_EVENT_CATEGORY,
    name: envelope.name,
    producer: "reader",
    payload: { ...envelope.payload, user_id: envelope.user_id },
    metadata: envelope.metadata,
    version: "1.0.0",
    status: "pending",
    priority: "normal",
    retry_count: 0,
  };

  // Fire-and-forget — never await UI-critical rendering on this.
  void Promise.resolve().then(() => eventBus.publish(record).catch(() => {}));

  return envelope;
}

/** Convenience shorthand for use inside React handlers. */
export function emitReader(
  user_id: string,
  name: ReaderEventName,
  payload: ReaderEventPayload = {},
): void {
  void publishReaderPlatformEvent({ user_id, name, payload });
}
