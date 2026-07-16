/**
 * RC6 — Operational telemetry.
 *
 * Standardises the events every module emits so we can measure
 * AI latency, recommendation quality, broken learning flows and
 * background job health from one dashboard. Storage-agnostic:
 * subscribers ship events to whatever backend they want.
 */

export type TelemetryEventKind =
  | "ai.request"
  | "ai.response"
  | "recommendation.shown"
  | "recommendation.acted"
  | "recommendation.dismissed"
  | "flow.started"
  | "flow.completed"
  | "flow.broken"
  | "background.job";

export type TelemetryEvent = {
  kind: TelemetryEventKind;
  module: string;
  userId?: string;
  at: string;
  durationMs?: number;
  ok?: boolean;
  metadata?: Record<string, unknown>;
};

type Sink = (event: TelemetryEvent) => void;

const sinks = new Set<Sink>();
const recent: TelemetryEvent[] = [];
const MAX_RECENT = 200;

export function addTelemetrySink(sink: Sink): () => void {
  sinks.add(sink);
  return () => sinks.delete(sink);
}

export function recordTelemetry(event: Omit<TelemetryEvent, "at"> & { at?: string }): void {
  const full: TelemetryEvent = { at: new Date().toISOString(), ...event };
  recent.push(full);
  if (recent.length > MAX_RECENT) recent.shift();
  sinks.forEach((s) => { try { s(full); } catch { /* isolate */ } });
}

export function recentTelemetry(kind?: TelemetryEventKind, limit = 50): TelemetryEvent[] {
  const filtered = kind ? recent.filter((e) => e.kind === kind) : recent;
  return filtered.slice(-limit).reverse();
}

/** Deterministic health snapshot for a status dashboard. */
export function telemetryHealth(): {
  aiLatencyMs: number | null;
  recommendationCTR: number | null;
  brokenFlows: number;
  backgroundFailures: number;
} {
  const aiResponses = recent.filter((e) => e.kind === "ai.response" && e.durationMs);
  const aiLatencyMs = aiResponses.length
    ? Math.round(aiResponses.reduce((s, e) => s + (e.durationMs ?? 0), 0) / aiResponses.length)
    : null;
  const shown = recent.filter((e) => e.kind === "recommendation.shown").length;
  const acted = recent.filter((e) => e.kind === "recommendation.acted").length;
  const recommendationCTR = shown ? Math.round((acted / shown) * 100) / 100 : null;
  const brokenFlows = recent.filter((e) => e.kind === "flow.broken").length;
  const backgroundFailures = recent.filter(
    (e) => e.kind === "background.job" && e.ok === false,
  ).length;
  return { aiLatencyMs, recommendationCTR, brokenFlows, backgroundFailures };
}

export function _resetTelemetryForTests(): void {
  sinks.clear();
  recent.length = 0;
}
