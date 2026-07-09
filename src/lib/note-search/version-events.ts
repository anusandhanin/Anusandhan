/**
 * Note Search — event helpers.
 *
 * Publishes search + version lifecycle events onto the shared workflow
 * event bus. Observability + KG consumers subscribe; this module never
 * writes to storage directly.
 */

import { eventBus, type EventRecord } from "@/lib/workflow";

export const VERSION_EVENTS = {
  SearchExecuted:     "search.executed",
  SearchResultOpened: "search.result.opened",
  VersionCreated:     "version.created",
  VersionRestored:    "version.restored",
  VersionCompared:    "version.compared",
  SnapshotCreated:    "snapshot.created",
} as const;

export type VersionEventName =
  (typeof VERSION_EVENTS)[keyof typeof VERSION_EVENTS];

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function publishVersionEvent(input: {
  user_id: string;
  name: VersionEventName;
  correlation_id?: string;
  payload?: Record<string, unknown>;
}): void {
  const record: EventRecord = {
    id: genId("ns"),
    correlation_id: input.correlation_id ?? genId("cor"),
    timestamp: new Date().toISOString(),
    category: "note-search",
    name: input.name,
    producer: "note-search",
    payload: { user_id: input.user_id, ...(input.payload ?? {}) },
    metadata: {},
    version: "1.0.0",
    status: "pending",
    priority: "normal",
    retry_count: 0,
  };
  void Promise.resolve().then(() => eventBus.publish(record).catch(() => {}));
}
