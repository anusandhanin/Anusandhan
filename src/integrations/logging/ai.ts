/**
 * AI-specific logging helpers (Prompt 21.2).
 *
 * Thin wrappers around the structured logger so call sites don't invent
 * their own field names. Every helper routes through `logger` and thus
 * inherits request-context enrichment automatically.
 */

import { logger } from "./logger";
import { normalizeError } from "./errors";

export interface AIRequestLog {
  provider: string;
  model: string;
  operation: "text" | "structured" | "embedding";
  cacheKey?: string;
  userId?: string;
  feature?: string;
}

export function logRequest(route: string, method: string, extra?: Record<string, unknown>): void {
  logger.info("request.start", { route, method, ...extra });
}

export function logAIRequest(payload: AIRequestLog): void {
  logger.debug("ai.request", { ...payload });
}

export function logAIResponse(payload: {
  provider: string;
  model: string;
  operation: string;
  latencyMs: number;
  attempts: number;
  cacheHit: boolean;
  inputTokens?: number;
  outputTokens?: number;
  estimatedCostUsd: number;
}): void {
  logger.info("ai.response", { ...payload });
}

export function logProviderFailover(payload: { fromProvider: string; toProvider: string; reason: string }): void {
  logger.warn("ai.failover", payload);
}

export function logCacheHit(cacheKey: string, kind: string): void {
  logger.debug("cache.hit", { kind, cacheKey });
}

export function logCacheMiss(cacheKey: string, kind: string): void {
  logger.debug("cache.miss", { kind, cacheKey });
}

export function logRateLimit(payload: { provider?: string; userId?: string; scope: "user" | "provider" }): void {
  logger.warn("rate_limit", payload);
}

export function logHealthCheck(name: string, status: "healthy" | "degraded" | "unavailable", detail?: string): void {
  const level = status === "healthy" ? "debug" : status === "degraded" ? "warn" : "error";
  logger.log(level, "health.check", { name, status, detail });
}

export function logError(err: unknown, extra?: Record<string, unknown>): void {
  const n = normalizeError(err);
  logger.error("error", { ...n, ...extra });
}
