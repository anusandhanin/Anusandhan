/**
 * Event Observability (P6).
 *
 * A single, always-on subscriber on the shared workflow event bus that
 * aggregates lightweight metrics: counts per category and per event name,
 * a rolling recent-events ring buffer, latency between correlated events,
 * and per-correlation trace grouping.
 *
 * Zero infra dependencies — reuses the in-memory event bus. Safe to call
 * `initializeEventObservability()` many times; idempotent.
 */
import { eventBus, type EventRecord } from "@/lib/workflow";

const MAX_RECENT = 500;
const MAX_TRACES = 200;

type Trace = {
  correlation_id: string;
  first_at: string;
  last_at: string;
  categories: string[];
  events: Array<{ name: string; category: string; timestamp: string }>;
};

type Metrics = {
  total: number;
  by_category: Record<string, number>;
  by_name: Record<string, number>;
  recent: EventRecord[];
  traces: Map<string, Trace>;
  started_at: string;
};

const metrics: Metrics = {
  total: 0,
  by_category: {},
  by_name: {},
  recent: [],
  traces: new Map(),
  started_at: new Date().toISOString(),
};

let installed = false;
let unsubscribe: (() => void) | null = null;

export function initializeEventObservability(): void {
  if (installed) return;
  installed = true;

  unsubscribe = eventBus.subscribe("observability:tap", (e: EventRecord) => {
    metrics.total += 1;
    metrics.by_category[e.category] = (metrics.by_category[e.category] ?? 0) + 1;
    metrics.by_name[e.name] = (metrics.by_name[e.name] ?? 0) + 1;

    metrics.recent.push(e);
    if (metrics.recent.length > MAX_RECENT) metrics.recent.shift();

    if (e.correlation_id) {
      let trace = metrics.traces.get(e.correlation_id);
      if (!trace) {
        if (metrics.traces.size >= MAX_TRACES) {
          const oldest = metrics.traces.keys().next().value;
          if (oldest) metrics.traces.delete(oldest);
        }
        trace = {
          correlation_id: e.correlation_id,
          first_at: e.timestamp,
          last_at: e.timestamp,
          categories: [],
          events: [],
        };
        metrics.traces.set(e.correlation_id, trace);
      }
      trace.last_at = e.timestamp;
      if (!trace.categories.includes(e.category)) trace.categories.push(e.category);
      trace.events.push({ name: e.name, category: e.category, timestamp: e.timestamp });
    }
  });
}

export function teardownEventObservability(): void {
  unsubscribe?.();
  unsubscribe = null;
  installed = false;
}

export type ObservabilitySnapshot = {
  total: number;
  started_at: string;
  by_category: Record<string, number>;
  top_events: Array<{ name: string; count: number }>;
  recent_count: number;
  trace_count: number;
};

export function getObservabilitySnapshot(): ObservabilitySnapshot {
  const top_events = Object.entries(metrics.by_name)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
  return {
    total: metrics.total,
    started_at: metrics.started_at,
    by_category: { ...metrics.by_category },
    top_events,
    recent_count: metrics.recent.length,
    trace_count: metrics.traces.size,
  };
}

export function getRecentEvents(limit = 50): EventRecord[] {
  return metrics.recent.slice(-Math.max(0, Math.min(limit, MAX_RECENT)));
}

export function getTrace(correlation_id: string): Trace | undefined {
  return metrics.traces.get(correlation_id);
}

export function listTraces(limit = 20): Trace[] {
  const arr = Array.from(metrics.traces.values());
  return arr.slice(-Math.max(0, Math.min(limit, MAX_TRACES)));
}

export function resetObservability(): void {
  metrics.total = 0;
  metrics.by_category = {};
  metrics.by_name = {};
  metrics.recent = [];
  metrics.traces.clear();
  metrics.started_at = new Date().toISOString();
}
