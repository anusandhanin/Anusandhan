/**
 * Unified AI surface (server-only).
 *
 * `generateText`, `generateStructured`, and `embeddings` funnel every
 * caller through capability-based routing, failover across providers,
 * per-user rate limiting, and TTL caching. Consumers never import an
 * adapter directly.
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

const DEFAULT_CACHE_TTL_MS = 5 * 60_000;

function shouldRetry(err: unknown): boolean {
  if (err instanceof AIError) return err.code === "rate_limit" || err.code === "provider";
  return true;
}

export async function generateText(req: AIGenerateRequest): Promise<AIGenerateResponse> {
  const started = Date.now();
  if (req.cacheKey) {
    const hit = cacheGet<AIGenerateResponse>(`text:${req.cacheKey}`);
    if (hit) return { ...hit, cached: true };
  }
  checkRateLimit(req.userId);

  const candidates = selectModels(req);
  if (candidates.length === 0) throw new AIError("no eligible model", "config");

  let attempts = 0;
  let lastErr: unknown;
  for (const { adapter, model } of candidates) {
    attempts += 1;
    try {
      const out = await adapter.generateText(req, model);
      const response: AIGenerateResponse = {
        ...out,
        cached: false,
        attempts,
        latencyMs: Date.now() - started,
      };
      if (req.cacheKey) {
        cacheSet(`text:${req.cacheKey}`, response, req.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS);
      }
      return response;
    } catch (err) {
      lastErr = err;
      if (!shouldRetry(err)) break;
    }
  }
  throw lastErr instanceof Error ? lastErr : new AIError("all providers failed", "provider");
}

export async function generateStructured<T = unknown>(
  req: AIStructuredRequest<T>,
): Promise<AIStructuredResponse<T>> {
  const started = Date.now();
  if (req.cacheKey) {
    const hit = cacheGet<AIStructuredResponse<T>>(`struct:${req.cacheKey}`);
    if (hit) return { ...hit, cached: true };
  }
  checkRateLimit(req.userId);

  const candidates = selectModels(req).filter(({ adapter }) => adapter.generateStructured);
  if (candidates.length === 0) throw new AIError("no structured-output model available", "config");

  let attempts = 0;
  let lastErr: unknown;
  for (const { adapter, model } of candidates) {
    attempts += 1;
    try {
      const out = await adapter.generateStructured!<T>(req, model);
      const response: AIStructuredResponse<T> = {
        ...out,
        cached: false,
        attempts,
        latencyMs: Date.now() - started,
      };
      if (req.cacheKey) {
        cacheSet(`struct:${req.cacheKey}`, response, req.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS);
      }
      return response;
    } catch (err) {
      lastErr = err;
      if (!shouldRetry(err)) break;
    }
  }
  throw lastErr instanceof Error ? lastErr : new AIError("all providers failed", "provider");
}

export async function embeddings(req: AIEmbeddingRequest): Promise<AIEmbeddingResponse> {
  checkRateLimit(req.userId);
  // Embeddings currently route through the Gemini adapter (Gateway supports
  // OpenAI + Google embedding models under one endpoint).
  const candidates = selectModels({ messages: [], capabilities: ["text"] })
    .filter(({ adapter }) => adapter.embeddings);
  if (candidates.length === 0) throw new AIError("no embeddings provider", "config");
  return candidates[0].adapter.embeddings!(req);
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
