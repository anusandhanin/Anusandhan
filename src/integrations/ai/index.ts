/**
 * Unified AI surface (server-only).
 *
 * `generateText`, `generateStructured`, and `embeddings` funnel every
 * caller through capability-based routing, failover across providers,
 * per-user rate limiting, and TTL caching. Consumers never import an
 * adapter directly.
 *
 * P21.2: every code path now emits telemetry + structured logs via the
 * monitoring/logging integrations. Behaviour is unchanged.
 */
import {
  type AIGenerateRequest,
  type AIGenerateResponse,
  type AIStructuredRequest,
  type AIStructuredResponse,
  type AIEmbeddingRequest,
  type AIEmbeddingResponse,
  AIError,
} from "./types";
import { selectModels } from "./registry";
import { cacheGet, cacheSet, checkRateLimit } from "./cache";
import { estimateCost, recordAI, startTrace } from "@/integrations/monitoring";
import {
  logAIRequest,
  logAIResponse,
  logCacheHit,
  logCacheMiss,
  logError,
  logProviderFailover,
  logRateLimit,
} from "@/integrations/logging";
import { normalizeError } from "@/integrations/logging/errors";

const DEFAULT_CACHE_TTL_MS = 5 * 60_000;

function shouldRetry(err: unknown): boolean {
  if (err instanceof AIError) return err.code === "rate_limit" || err.code === "provider";
  return true;
}

export async function generateText(req: AIGenerateRequest): Promise<AIGenerateResponse> {
  const trace = startTrace("ai.generateText");
  const started = Date.now();

  if (req.cacheKey) {
    const hit = cacheGet<AIGenerateResponse>(`text:${req.cacheKey}`);
    if (hit) {
      logCacheHit(req.cacheKey, "ai.text");
      recordAI({
        operation: "text",
        provider: hit.provider,
        model: hit.model,
        attempts: 0,
        failoverCount: 0,
        latencyMs: Date.now() - started,
        inputTokens: hit.usage?.promptTokens,
        outputTokens: hit.usage?.completionTokens,
        estimatedCostUsd: 0,
        cacheHit: true,
        rateLimited: false,
        userId: req.userId,
      });
      trace.end();
      return { ...hit, cached: true };
    }
    logCacheMiss(req.cacheKey, "ai.text");
  }

  try {
    checkRateLimit(req.userId);
  } catch (err) {
    logRateLimit({ userId: req.userId, scope: "user" });
    throw err;
  }

  const candidates = selectModels(req);
  if (candidates.length === 0) throw new AIError("no eligible model", "config");

  logAIRequest({
    provider: candidates[0].adapter.id,
    model: candidates[0].model.id,
    operation: "text",
    cacheKey: req.cacheKey,
    userId: req.userId,
  });

  let attempts = 0;
  let failovers = 0;
  let lastErr: unknown;
  let prev: { provider: string } | undefined;

  for (const { adapter, model } of candidates) {
    attempts += 1;
    if (prev && prev.provider !== adapter.id) {
      failovers += 1;
      logProviderFailover({
        fromProvider: prev.provider,
        toProvider: adapter.id,
        reason: lastErr instanceof Error ? lastErr.message : "unknown",
      });
    }
    prev = { provider: adapter.id };

    try {
      const out = await trace.stage(`provider:${adapter.id}`, () => adapter.generateText(req, model));
      const latencyMs = Date.now() - started;
      const response: AIGenerateResponse = {
        ...out,
        cached: false,
        attempts,
        latencyMs,
      };
      if (req.cacheKey) {
        cacheSet(`text:${req.cacheKey}`, response, req.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS);
      }
      const inputTokens = out.usage?.promptTokens ?? 0;
      const outputTokens = out.usage?.completionTokens ?? 0;
      recordAI({
        operation: "text",
        provider: out.provider,
        model: out.model,
        attempts,
        failoverCount: failovers,
        latencyMs,
        inputTokens,
        outputTokens,
        estimatedCostUsd: estimateCost(inputTokens, outputTokens, model.costPer1kInput, model.costPer1kOutput),
        cacheHit: false,
        rateLimited: false,
        userId: req.userId,
      });
      logAIResponse({
        provider: out.provider,
        model: out.model,
        operation: "text",
        latencyMs,
        attempts,
        cacheHit: false,
        inputTokens,
        outputTokens,
        estimatedCostUsd: estimateCost(inputTokens, outputTokens, model.costPer1kInput, model.costPer1kOutput),
      });
      trace.end();
      return response;
    } catch (err) {
      lastErr = err;
      logError(err, { adapter: adapter.id, model: model.id });
      if (!shouldRetry(err)) break;
    }
  }

  const normalized = normalizeError(lastErr);
  recordAI({
    operation: "text",
    provider: prev?.provider ?? "unknown",
    model: "unknown",
    attempts,
    failoverCount: failovers,
    latencyMs: Date.now() - started,
    estimatedCostUsd: 0,
    cacheHit: false,
    rateLimited: normalized.category === "rate_limit",
    errorCategory: normalized.category,
    userId: req.userId,
  });
  trace.end();
  throw lastErr instanceof Error ? lastErr : new AIError("all providers failed", "provider");
}

export async function generateStructured<T = unknown>(
  req: AIStructuredRequest<T>,
): Promise<AIStructuredResponse<T>> {
  const trace = startTrace("ai.generateStructured");
  const started = Date.now();

  if (req.cacheKey) {
    const hit = cacheGet<AIStructuredResponse<T>>(`struct:${req.cacheKey}`);
    if (hit) {
      logCacheHit(req.cacheKey, "ai.structured");
      trace.end();
      return { ...hit, cached: true };
    }
    logCacheMiss(req.cacheKey, "ai.structured");
  }

  try {
    checkRateLimit(req.userId);
  } catch (err) {
    logRateLimit({ userId: req.userId, scope: "user" });
    throw err;
  }

  const candidates = selectModels(req).filter(({ adapter }) => adapter.generateStructured);
  if (candidates.length === 0) throw new AIError("no structured-output model available", "config");

  let attempts = 0;
  let failovers = 0;
  let lastErr: unknown;
  let prev: { provider: string } | undefined;

  for (const { adapter, model } of candidates) {
    attempts += 1;
    if (prev && prev.provider !== adapter.id) {
      failovers += 1;
      logProviderFailover({
        fromProvider: prev.provider,
        toProvider: adapter.id,
        reason: lastErr instanceof Error ? lastErr.message : "unknown",
      });
    }
    prev = { provider: adapter.id };
    try {
      const out = await trace.stage(`provider:${adapter.id}`, () => adapter.generateStructured!<T>(req, model));
      const latencyMs = Date.now() - started;
      const response: AIStructuredResponse<T> = {
        ...out,
        cached: false,
        attempts,
        latencyMs,
      };
      if (req.cacheKey) {
        cacheSet(`struct:${req.cacheKey}`, response, req.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS);
      }
      const inputTokens = out.usage?.promptTokens ?? 0;
      const outputTokens = out.usage?.completionTokens ?? 0;
      recordAI({
        operation: "structured",
        provider: out.provider,
        model: out.model,
        attempts,
        failoverCount: failovers,
        latencyMs,
        inputTokens,
        outputTokens,
        estimatedCostUsd: estimateCost(inputTokens, outputTokens, model.costPer1kInput, model.costPer1kOutput),
        cacheHit: false,
        rateLimited: false,
        structuredOk: true,
        userId: req.userId,
      });
      trace.end();
      return response;
    } catch (err) {
      lastErr = err;
      logError(err, { adapter: adapter.id, model: model.id });
      if (!shouldRetry(err)) break;
    }
  }

  const normalized = normalizeError(lastErr);
  recordAI({
    operation: "structured",
    provider: prev?.provider ?? "unknown",
    model: "unknown",
    attempts,
    failoverCount: failovers,
    latencyMs: Date.now() - started,
    estimatedCostUsd: 0,
    cacheHit: false,
    rateLimited: normalized.category === "rate_limit",
    structuredOk: false,
    errorCategory: normalized.category,
    userId: req.userId,
  });
  trace.end();
  throw lastErr instanceof Error ? lastErr : new AIError("all providers failed", "provider");
}

export async function embeddings(req: AIEmbeddingRequest): Promise<AIEmbeddingResponse> {
  const trace = startTrace("ai.embeddings");
  const started = Date.now();
  try {
    checkRateLimit(req.userId);
  } catch (err) {
    logRateLimit({ userId: req.userId, scope: "user" });
    throw err;
  }
  const candidates = selectModels({ messages: [], capabilities: ["text"] })
    .filter(({ adapter }) => adapter.embeddings);
  if (candidates.length === 0) throw new AIError("no embeddings provider", "config");
  try {
    const out = await trace.stage(`provider:${candidates[0].adapter.id}`, () =>
      candidates[0].adapter.embeddings!(req),
    );
    const latencyMs = Date.now() - started;
    recordAI({
      operation: "embedding",
      provider: candidates[0].adapter.id,
      model: out.model,
      attempts: 1,
      failoverCount: 0,
      latencyMs,
      inputTokens: out.usage?.promptTokens,
      outputTokens: 0,
      estimatedCostUsd: 0,
      cacheHit: false,
      rateLimited: false,
      userId: req.userId,
    });
    trace.end();
    return out;
  } catch (err) {
    const normalized = normalizeError(err);
    recordAI({
      operation: "embedding",
      provider: candidates[0].adapter.id,
      model: "unknown",
      attempts: 1,
      failoverCount: 0,
      latencyMs: Date.now() - started,
      estimatedCostUsd: 0,
      cacheHit: false,
      rateLimited: normalized.category === "rate_limit",
      errorCategory: normalized.category,
      userId: req.userId,
    });
    logError(err);
    trace.end();
    throw err;
  }
}

export { AIError } from "./types";
export type {
  AIGenerateRequest,
  AIGenerateResponse,
  AIStructuredRequest,
  AIStructuredResponse,
  AIEmbeddingRequest,
  AIEmbeddingResponse,
  AICapability,
  AIProviderId,
  AIModelSpec,
} from "./types";
export { listProviders, findModel, selectModels } from "./registry";
