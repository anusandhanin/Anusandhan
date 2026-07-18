/**
 * Telemetry Runtime — uniform event stream for every capability.
 *
 * Sinks are pluggable; by default events are buffered in memory so
 * consumers (analytics, observability) can drain them. No I/O here.
 */

import type { TelemetryEvent } from "./types";

type Sink = (e: TelemetryEvent) => void;
const sinks = new Set<Sink>();
const buffer: TelemetryEvent[] = [];
const MAX = 500;

export function registerTelemetrySink(sink: Sink): () => void {
  sinks.add(sink);
  return () => sinks.delete(sink);
}

export function emit(event: TelemetryEvent): void {
  buffer.push(event);
  if (buffer.length > MAX) buffer.splice(0, buffer.length - MAX);
  for (const s of sinks) {
    try {
      s(event);
    } catch {
      /* sinks never break the runtime */
    }
  }
}

export function drainTelemetry(): TelemetryEvent[] {
  return buffer.splice(0, buffer.length);
}

export function peekTelemetry(): TelemetryEvent[] {
  return buffer.slice();
}

export function __resetTelemetry(): void {
  sinks.clear();
  buffer.length = 0;
}
