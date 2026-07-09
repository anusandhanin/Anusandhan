/**
 * Reader Observability consumer.
 *
 * Aggregates lightweight metrics for every reader.* event so operators
 * can inspect "how loud is the reader event stream, and are consumers
 * keeping up?" without reaching into per-consumer state.
 */

import type { EventRecord } from "@/lib/workflow";

export type ReaderObservabilitySnapshot = {
  events_published: number;
  events_failed: number;
  by_event: Record<string, number>;
  max_latency_ms: number;
  avg_latency_ms: number;
  last_event_at?: string;
};

const snapshot: ReaderObservabilitySnapshot = {
  events_published: 0,
  events_failed: 0,
  by_event: {},
  max_latency_ms: 0,
  avg_latency_ms: 0,
};

let latencySum = 0;
let latencySamples = 0;

export function handleObservabilityEvent(e: EventRecord): void {
  snapshot.events_published += 1;
  snapshot.by_event[e.name] = (snapshot.by_event[e.name] ?? 0) + 1;
  snapshot.last_event_at = e.timestamp;

  const emittedAt = Date.parse(e.timestamp);
  if (!Number.isNaN(emittedAt)) {
    const latency = Math.max(0, Date.now() - emittedAt);
    latencySum += latency;
    latencySamples += 1;
    snapshot.avg_latency_ms = Math.round(latencySum / latencySamples);
    if (latency > snapshot.max_latency_ms) snapshot.max_latency_ms = latency;
  }

  if (e.status === "failed" || e.status === "dead_letter") {
    snapshot.events_failed += 1;
  }
}

export function getReaderObservability(): ReaderObservabilitySnapshot {
  return {
    ...snapshot,
    by_event: { ...snapshot.by_event },
  };
}

export function resetReaderObservabilityForTests(): void {
  snapshot.events_published = 0;
  snapshot.events_failed = 0;
  snapshot.by_event = {};
  snapshot.max_latency_ms = 0;
  snapshot.avg_latency_ms = 0;
  snapshot.last_event_at = undefined;
  latencySum = 0;
  latencySamples = 0;
}
