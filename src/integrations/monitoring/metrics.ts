/**
 * In-memory rolling metrics store (Prompt 21.2).
 *
 * Cloudflare Workers isolates are short-lived, so we keep telemetry in a
 * bounded ring buffer and derive aggregates on read. External metric
 * backends are intentionally out of scope for this slice.
 */

import type {
  AITelemetryEvent,
  CostAggregate,
  LatencyStats,
  MetricsSnapshot,
  NormalizedError,
  ProviderStats,
} from "./types";

const MAX_EVENTS = 500;
const MAX_ERRORS = 100;

const events: AITelemetryEvent[] = [];
const errorLog: NormalizedError[] = [];

const counters = {
  requests: 0,
  failures: 0,
  cacheHits: 0,
  cacheMisses: 0,
  rateLimits: 0,
  failovers: 0,
  estimatedCostUsd: 0,
};

const requestLatency: number[] = [];
const MAX_LATENCY_SAMPLES = 500;

function push<T>(buf: T[], item: T, cap: number): void {
  buf.push(item);
  if (buf.length > cap) buf.splice(0, buf.length - cap);
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx] ?? 0;
}

function stats(values: number[]): LatencyStats {
  if (values.length === 0) return { count: 0, avg: 0, p95: 0, p99: 0, max: 0 };
  const sum = values.reduce((a, b) => a + b, 0);
  return {
    count: values.length,
    avg: Math.round(sum / values.length),
    p95: Math.round(percentile(values, 95)),
    p99: Math.round(percentile(values, 99)),
    max: Math.round(Math.max(...values)),
  };
}

export function recordAIEvent(evt: AITelemetryEvent): void {
  push(events, evt, MAX_EVENTS);
  counters.requests += 1;
  counters.estimatedCostUsd += evt.estimatedCostUsd;
  if (evt.cacheHit) counters.cacheHits += 1;
  else counters.cacheMisses += 1;
  if (evt.rateLimited) counters.rateLimits += 1;
  if (evt.failoverCount > 0) counters.failovers += evt.failoverCount;
  if (evt.errorCategory) counters.failures += 1;
}

export function recordRequestLatency(ms: number): void {
  push(requestLatency, ms, MAX_LATENCY_SAMPLES);
}

export function recordError(err: NormalizedError): void {
  push(errorLog, err, MAX_ERRORS);
}

function aggregate(scope: CostAggregate["scope"], key: (e: AITelemetryEvent) => string | undefined): CostAggregate[] {
  const map = new Map<string, CostAggregate>();
  for (const e of events) {
    const k = key(e);
    if (!k) continue;
    const bucket = map.get(k) ?? {
      scope,
      key: k,
      requests: 0,
      totalCostUsd: 0,
      inputTokens: 0,
      outputTokens: 0,
    };
    bucket.requests += 1;
    bucket.totalCostUsd += e.estimatedCostUsd;
    bucket.inputTokens += e.inputTokens ?? 0;
    bucket.outputTokens += e.outputTokens ?? 0;
    map.set(k, bucket);
  }
  return [...map.values()].sort((a, b) => b.totalCostUsd - a.totalCostUsd);
}

function providerStats(): ProviderStats[] {
  const byProvider = new Map<string, AITelemetryEvent[]>();
  for (const e of events) {
    const arr = byProvider.get(e.provider) ?? [];
    arr.push(e);
    byProvider.set(e.provider, arr);
  }
  return [...byProvider.entries()].map(([provider, list]) => {
    const modelCounts = new Map<string, number>();
    for (const e of list) modelCounts.set(e.model, (modelCounts.get(e.model) ?? 0) + 1);
    return {
      provider,
      requests: list.length,
      failures: list.filter((e) => e.errorCategory).length,
      failovers: list.reduce((n, e) => n + e.failoverCount, 0),
      cacheHits: list.filter((e) => e.cacheHit).length,
      rateLimits: list.filter((e) => e.rateLimited).length,
      estimatedCostUsd: list.reduce((n, e) => n + e.estimatedCostUsd, 0),
      latency: stats(list.map((e) => e.latencyMs)),
      topModels: [...modelCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([model, requests]) => ({ model, requests })),
    };
  });
}

export function getMetricsSnapshot(): MetricsSnapshot {
  const now = Date.now();
  const from = events.length > 0 ? new Date(events[0].timestamp).getTime() : now;
  const aiLatency = events.filter((e) => e.operation !== "embedding").map((e) => e.latencyMs);
  const embeddingLatency = events.filter((e) => e.operation === "embedding").map((e) => e.latencyMs);
  const streamingLatency = events.filter((e) => e.streamingMs).map((e) => e.streamingMs!);

  return {
    window: { fromMs: from, toMs: now, retainedEvents: events.length, capacity: MAX_EVENTS },
    totals: { ...counters, estimatedCostUsd: round(counters.estimatedCostUsd) },
    latency: {
      request: stats(requestLatency),
      ai: stats(aiLatency),
      embedding: stats(embeddingLatency),
      streaming: stats(streamingLatency),
    },
    providers: providerStats().map((p) => ({ ...p, estimatedCostUsd: round(p.estimatedCostUsd) })),
    recentErrors: errorLog.slice(-20).reverse(),
    costs: {
      perUser: aggregate("user", (e) => e.userId).slice(0, 20),
      perProvider: aggregate("provider", (e) => e.provider),
      perModel: aggregate("model", (e) => e.model),
      perFeature: aggregate("feature", (e) => e.feature),
      perDay: aggregate("day", (e) => e.timestamp.slice(0, 10)),
      perMonth: aggregate("month", (e) => e.timestamp.slice(0, 7)),
    },
  };
}

function round(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

/** Test helper — clears all in-memory metrics. Not exported from the barrel. */
export function __resetMetricsForTesting(): void {
  events.length = 0;
  errorLog.length = 0;
  requestLatency.length = 0;
  counters.requests = 0;
  counters.failures = 0;
  counters.cacheHits = 0;
  counters.cacheMisses = 0;
  counters.rateLimits = 0;
  counters.failovers = 0;
  counters.estimatedCostUsd = 0;
}
