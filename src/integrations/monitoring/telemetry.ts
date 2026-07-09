/**
 * AI telemetry + tracing (Prompt 21.2).
 *
 * `startTrace` records ordered stage timings for a single logical operation
 * (route → router → provider → cache). `recordAI` merges telemetry into the
 * rolling metrics store, structured logs, and error log.
 */

import type {
  AITelemetryEvent,
  NormalizedErrorCategory,
} from "./types";
import { recordAIEvent, recordError, recordRequestLatency } from "./metrics";
import { logger } from "@/integrations/logging/logger";
import { getCurrentRequestContext } from "@/integrations/logging/request";

export interface TraceStage {
  name: string;
  startedMs: number;
  durationMs: number;
  detail?: Record<string, unknown>;
}

export interface Trace {
  name: string;
  correlationId: string;
  startedAt: number;
  stages: TraceStage[];
  end(): { totalMs: number; stages: TraceStage[] };
  stage<T>(name: string, fn: () => Promise<T> | T, detail?: Record<string, unknown>): Promise<T>;
}

export function startTrace(name: string): Trace {
  const ctx = getCurrentRequestContext();
  const startedAt = Date.now();
  const stages: TraceStage[] = [];

  const trace: Trace = {
    name,
    correlationId: ctx?.correlationId ?? "trace-detached",
    startedAt,
    stages,
    async stage<T>(stageName: string, fn: () => Promise<T> | T, detail?: Record<string, unknown>): Promise<T> {
      const start = Date.now();
      try {
        return await fn();
      } finally {
        stages.push({ name: stageName, startedMs: start - startedAt, durationMs: Date.now() - start, detail });
      }
    },
    end() {
      const totalMs = Date.now() - startedAt;
      recordRequestLatency(totalMs);
      logger.debug("trace.complete", { trace: name, totalMs, stages });
      return { totalMs, stages };
    },
  };

  return trace;
}

/** Estimate USD cost from token counts + relative price weights ($ / 1k). */
export function estimateCost(inputTokens: number, outputTokens: number, inCost1k: number, outCost1k: number): number {
  return (inputTokens / 1000) * inCost1k + (outputTokens / 1000) * outCost1k;
}

export function recordAI(evt: Omit<AITelemetryEvent, "timestamp" | "correlationId" | "requestId"> & {
  timestamp?: string;
}): AITelemetryEvent {
  const ctx = getCurrentRequestContext();
  const full: AITelemetryEvent = {
    ...evt,
    timestamp: evt.timestamp ?? new Date().toISOString(),
    correlationId: ctx?.correlationId,
    requestId: ctx?.requestId,
  };
  recordAIEvent(full);
  return full;
}

export function noteErrorCategory(category: NormalizedErrorCategory, provider?: string): void {
  recordError({
    category,
    message: `${category}${provider ? ` on ${provider}` : ""}`,
    provider,
    correlationId: getCurrentRequestContext()?.correlationId,
    timestamp: new Date().toISOString(),
  });
}
