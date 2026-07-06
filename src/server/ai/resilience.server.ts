// AI resilience layer: provider registry, health scoring, circuit breaker,
// intelligent failover, retry policy, request tracing, and structured metrics.
//
// This wraps the existing provider factories WITHOUT modifying them. Every
// call site goes through `runResilient()`, which iterates a fallback chain
// and honors a retry policy classified by AIErrorCode.
//
// In-memory only — per-worker. Fine for observability; a persistent store
// (Redis/Upstash) can plug in later without changing call sites.

import { AIError, safeLog, type AIErrorCode } from "./errors.server";
import { createGeminiProvider } from "./gemini.server";
import { createOpenAIProvider } from "./openai.server";
import { createNaraRouterProvider } from "./nararouter.server";
import type { AIProvider } from "./provider.server";

export type ProviderKey = "nararouter" | "gemini" | "openai";

export type ProviderSpec = { key: ProviderKey; model?: string };

export type TaskKind =
  | "notes" | "quiz" | "mock" | "flashcards" | "planner"
  | "mindmap" | "infographic" | "doubt" | "ramanCard"
  | "mentor" | "recovery" | "weakness" | "recommend"
  | "revisionPack" | "explain" | "mockAnalysis" | "search";

// ---------- Provider factory ----------

export function makeProvider(spec: ProviderSpec): AIProvider {
  switch (spec.key) {
    case "gemini": return createGeminiProvider(spec.model);
    case "openai": return createOpenAIProvider(spec.model);
    case "nararouter":
    default: return createNaraRouterProvider(spec.model);
  }
}

// ---------- Retry / failover classification ----------

// Codes we retry on the SAME provider (transient).
const RETRYABLE_SAME: ReadonlySet<AIErrorCode> = new Set([
  "timeout", "upstream", "rate_limited",
]);

// Codes that make us fall over to the NEXT provider in the chain.
const FAILOVER: ReadonlySet<AIErrorCode> = new Set([
  "timeout", "upstream", "rate_limited",
  "no_key", "provider_auth", "credits_exhausted",
  "model_unavailable",
]);

// Codes that are terminal — never retry, never failover.
const TERMINAL: ReadonlySet<AIErrorCode> = new Set([
  "invalid_input", "blocked", "unauthorized",
]);

export function isRetryable(code: AIErrorCode) { return RETRYABLE_SAME.has(code); }
export function shouldFailover(code: AIErrorCode) { return FAILOVER.has(code) && !TERMINAL.has(code); }

// ---------- Health scoring + circuit breaker ----------

type Health = {
  key: ProviderKey;
  successes: number;
  failures: number;
  timeouts: number;
  rateLimited: number;
  fivexx: number;
  lastLatencyMs: number;
  latencySumMs: number;
  latencyCount: number;
  lastSuccessAt?: number;
  lastFailureAt?: number;
  lastError?: { code: AIErrorCode; message: string };
  // Circuit breaker
  circuit: "closed" | "open" | "half_open";
  consecutiveFailures: number;
  openUntil?: number;
};

const HEALTH: Map<ProviderKey, Health> = new Map();

const CIRCUIT_OPEN_MS = 30_000;
const FAIL_THRESHOLD = 4;

function health(key: ProviderKey): Health {
  let h = HEALTH.get(key);
  if (!h) {
    h = {
      key, successes: 0, failures: 0, timeouts: 0, rateLimited: 0, fivexx: 0,
      lastLatencyMs: 0, latencySumMs: 0, latencyCount: 0,
      circuit: "closed", consecutiveFailures: 0,
    };
    HEALTH.set(key, h);
  }
  return h;
}

function recordSuccess(key: ProviderKey, latencyMs: number) {
  const h = health(key);
  h.successes += 1;
  h.lastLatencyMs = latencyMs;
  h.latencySumMs += latencyMs;
  h.latencyCount += 1;
  h.lastSuccessAt = Date.now();
  h.consecutiveFailures = 0;
  h.circuit = "closed";
  h.openUntil = undefined;
}

function recordFailure(key: ProviderKey, err: AIError, latencyMs: number) {
  const h = health(key);
  h.failures += 1;
  h.lastLatencyMs = latencyMs;
  h.lastFailureAt = Date.now();
  h.lastError = { code: err.code, message: err.message };
  if (err.code === "timeout") h.timeouts += 1;
  if (err.code === "rate_limited") h.rateLimited += 1;
  if (err.status >= 500 && err.status < 600) h.fivexx += 1;
  // Only advance breaker for provider-side faults, not user-side ones.
  if (shouldFailover(err.code)) {
    h.consecutiveFailures += 1;
    if (h.consecutiveFailures >= FAIL_THRESHOLD) {
      h.circuit = "open";
      h.openUntil = Date.now() + CIRCUIT_OPEN_MS;
    }
  }
}

function breakerAvailable(key: ProviderKey): boolean {
  const h = health(key);
  if (h.circuit === "closed") return true;
  if (h.openUntil && Date.now() > h.openUntil) {
    h.circuit = "half_open"; // one probe allowed
    return true;
  }
  return false;
}

export function getHealthSnapshot() {
  return Array.from(HEALTH.values()).map((h) => ({
    provider: h.key,
    circuit: h.circuit,
    openUntil: h.openUntil ?? null,
    successRate: h.successes + h.failures === 0
      ? null
      : Number((h.successes / (h.successes + h.failures)).toFixed(3)),
    avgLatencyMs: h.latencyCount === 0 ? null : Math.round(h.latencySumMs / h.latencyCount),
    lastLatencyMs: h.lastLatencyMs || null,
    successes: h.successes,
    failures: h.failures,
    timeouts: h.timeouts,
    rateLimited: h.rateLimited,
    fivexx: h.fivexx,
    lastSuccessAt: h.lastSuccessAt ?? null,
    lastFailureAt: h.lastFailureAt ?? null,
    lastError: h.lastError ?? null,
  }));
}

// ---------- Runner ----------

export type RunContext = {
  traceId: string;
  kind: string;
  chain: ProviderSpec[];
  attempted: Array<{ provider: ProviderKey; model?: string; ok: boolean; latencyMs: number; code?: AIErrorCode; message?: string }>;
  retryCount: number;
  fallbackCount: number;
  finalProvider?: ProviderKey;
  finalModel?: string;
};

export function newTraceId(): string {
  try { return crypto.randomUUID(); } catch { return `t_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`; }
}

const SAME_PROVIDER_RETRIES = 1; // transient retry on same provider before failover

export async function runResilient<T>(
  ctx: RunContext,
  fn: (provider: AIProvider, spec: ProviderSpec) => Promise<T>,
): Promise<T> {
  let lastErr: AIError | null = null;

  for (let i = 0; i < ctx.chain.length; i++) {
    const spec = ctx.chain[i];
    if (!breakerAvailable(spec.key)) {
      safeLog("resilience", { traceId: ctx.traceId, phase: "breaker_open_skip", provider: spec.key });
      ctx.attempted.push({ provider: spec.key, model: spec.model, ok: false, latencyMs: 0, code: "upstream", message: "circuit_open" });
      lastErr = new AIError("upstream", "Provider circuit open", 503, { provider: spec.key, model: spec.model });
      continue;
    }

    const provider = makeProvider(spec);

    for (let attempt = 0; attempt <= SAME_PROVIDER_RETRIES; attempt++) {
      const start = Date.now();
      try {
        const result = await fn(provider, spec);
        const latency = Date.now() - start;
        recordSuccess(spec.key, latency);
        ctx.attempted.push({ provider: spec.key, model: spec.model, ok: true, latencyMs: latency });
        ctx.finalProvider = spec.key;
        ctx.finalModel = spec.model;
        safeLog("resilience", {
          traceId: ctx.traceId, phase: "success", kind: ctx.kind,
          provider: spec.key, model: spec.model, latencyMs: latency,
          retryCount: ctx.retryCount, fallbackCount: ctx.fallbackCount,
        });
        return result;
      } catch (err) {
        const e = err instanceof AIError ? err : new AIError("unknown", "Provider error", 500);
        const latency = Date.now() - start;
        recordFailure(spec.key, e, latency);
        ctx.attempted.push({ provider: spec.key, model: spec.model, ok: false, latencyMs: latency, code: e.code, message: e.message });
        lastErr = e;
        safeLog("resilience", {
          traceId: ctx.traceId, phase: "attempt_failed", kind: ctx.kind,
          provider: spec.key, model: spec.model, code: e.code, status: e.status, latencyMs: latency, attempt,
        });

        if (TERMINAL.has(e.code)) {
          // Never retry, never failover. Bubble up.
          throw enrich(e, ctx);
        }
        if (isRetryable(e.code) && attempt < SAME_PROVIDER_RETRIES) {
          ctx.retryCount += 1;
          const backoff = 400 * (attempt + 1) + Math.floor(Math.random() * 300);
          await new Promise((r) => setTimeout(r, backoff));
          continue;
        }
        // Move on to next provider.
        break;
      }
    }
    ctx.fallbackCount += 1;
  }

  const err = lastErr ?? new AIError("unknown", "All AI providers failed.", 502);
  throw enrich(err, ctx);
}

function enrich(err: AIError, ctx: RunContext): AIError {
  const debug = {
    ...(err.debug ?? {}),
    traceId: ctx.traceId,
    kind: ctx.kind,
    retryCount: ctx.retryCount,
    fallbackCount: ctx.fallbackCount,
    fallbackChain: ctx.chain.map((c) => `${c.key}${c.model ? `:${c.model}` : ""}`),
    attempted: ctx.attempted,
  };
  return new AIError(err.code, err.message, err.status, debug);
}
