import type { ObservabilityEvent, ObservabilityEventType, UUID } from "../types";
import type { MemoryStore } from "../storage/memory-store";

function uuid(): UUID {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export class EventCollector {
  private subscribers = new Set<(e: ObservabilityEvent) => void>();

  constructor(private store: MemoryStore) {}

  emit(
    type: ObservabilityEventType,
    payload?: Record<string, unknown>,
    opts?: Partial<Pick<ObservabilityEvent, "traceId" | "spanId" | "actor" | "tags">>,
  ): ObservabilityEvent {
    const event: ObservabilityEvent = {
      id: uuid(),
      type,
      timestamp: new Date().toISOString(),
      payload,
      ...opts,
    };
    this.store.writeEvent(event);
    for (const sub of this.subscribers) {
      try {
        sub(event);
      } catch {
        /* subscribers must not break the pipeline */
      }
    }
    return event;
  }

  subscribe(fn: (e: ObservabilityEvent) => void): () => void {
    this.subscribers.add(fn);
    return () => this.subscribers.delete(fn);
  }

  query(filter?: (e: ObservabilityEvent) => boolean) {
    return this.store.listEvents(filter);
  }
}
