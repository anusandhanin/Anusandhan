import type {
  MetricPoint,
  ObservabilityEvent,
  Span,
  Trace,
} from "../types";

/**
 * In-memory ring buffer store. Additive default backend so the observability
 * layer works without external infra. Swap via createObservability({ storage }).
 */
export class MemoryStore {
  private metrics: MetricPoint[] = [];
  private events: ObservabilityEvent[] = [];
  private spans = new Map<string, Span>();
  private traces = new Map<string, Trace>();

  constructor(private capacity = 100_000) {}

  writeMetric(m: MetricPoint) {
    this.metrics.push(m);
    if (this.metrics.length > this.capacity) this.metrics.shift();
  }
  writeEvent(e: ObservabilityEvent) {
    this.events.push(e);
    if (this.events.length > this.capacity) this.events.shift();
  }
  upsertSpan(s: Span) {
    this.spans.set(s.spanId, s);
    const trace = this.traces.get(s.traceId);
    if (trace) {
      const idx = trace.spans.findIndex((x) => x.spanId === s.spanId);
      if (idx >= 0) trace.spans[idx] = s;
      else trace.spans.push(s);
    } else {
      this.traces.set(s.traceId, {
        traceId: s.traceId,
        rootSpanId: s.spanId,
        spans: [s],
        startTime: s.startTime,
        status: s.status,
      });
    }
  }
  finishTrace(traceId: string, endTime: string) {
    const t = this.traces.get(traceId);
    if (!t) return;
    t.endTime = endTime;
    t.durationMs =
      new Date(endTime).getTime() - new Date(t.startTime).getTime();
    t.status = t.spans.some((s) => s.status === "error") ? "error" : "ok";
  }

  listMetrics(filter?: (m: MetricPoint) => boolean) {
    return filter ? this.metrics.filter(filter) : [...this.metrics];
  }
  listEvents(filter?: (e: ObservabilityEvent) => boolean) {
    return filter ? this.events.filter(filter) : [...this.events];
  }
  getTrace(traceId: string) {
    return this.traces.get(traceId);
  }
  listTraces() {
    return [...this.traces.values()];
  }
}
