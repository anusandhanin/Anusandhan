/**
 * Telemetry (V4) — contract layer.
 *
 * A single sink for capability-level events. Adapters may attach real
 * transports (Supabase, PostHog, etc.). Consumers never call the
 * transports directly.
 */

export interface CapabilityEvent {
  capabilityId: string;
  name: string;
  at: string; // ISO
  userId?: string;
  payload?: Record<string, unknown>;
}

type Sink = (event: CapabilityEvent) => void | Promise<void>;

const sinks = new Set<Sink>();

export function attachTelemetrySink(sink: Sink): () => void {
  sinks.add(sink);
  return () => sinks.delete(sink);
}

export function emit(event: Omit<CapabilityEvent, "at"> & { at?: string }): void {
  const full: CapabilityEvent = { at: new Date().toISOString(), ...event };
  for (const sink of sinks) {
    try {
      void sink(full);
    } catch {
      /* telemetry must never throw */
    }
  }
}

export function __resetTelemetry(): void {
  sinks.clear();
}
