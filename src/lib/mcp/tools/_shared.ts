import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { ToolContext } from "@lovable.dev/mcp-js";

// ---------------------------------------------------------------------------
// Supabase client scoped to the signed-in student (RLS applies as that user).
// ---------------------------------------------------------------------------
export function supabaseForUser(ctx: ToolContext): SupabaseClient {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: `Bearer ${ctx.getToken()}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function requireAuth(ctx: ToolContext) {
  if (!ctx.isAuthenticated()) {
    return fail("UNAUTHENTICATED", "Not authenticated", { retryable: false });
  }
  return null;
}

// ---------------------------------------------------------------------------
// Rich metadata attached to every MCP response (§5).
// ---------------------------------------------------------------------------
export const PLATFORM_VERSION = "1.0.0";
export const SCHEMA_VERSION = "2026-07-16";

export interface ToolMeta {
  tool: string;
  toolVersion: string;
  schemaVersion: string;
  platformVersion: string;
  pipeline?: string;
  generatedBy: string;
  timestamp: string;
  executionTimeMs: number;
  source: string;
  requestId: string;
  cacheHit?: boolean;
}

function newRequestId(): string {
  // Prefer crypto.randomUUID when available (Workers + modern Node).
  const g = globalThis as any;
  if (g.crypto?.randomUUID) return g.crypto.randomUUID();
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function startTimer() {
  const t0 = Date.now();
  return () => Date.now() - t0;
}

export interface OkOptions {
  tool?: string;
  toolVersion?: string;
  pipeline?: string;
  executionTimeMs?: number;
  cacheHit?: boolean;
  source?: string;
}

/**
 * Structured success response.
 *
 * Backwards-compatible: `ok(structured)` and `ok(structured, "text")` still work
 * exactly like before, so every existing tool keeps its shape. The new third
 * argument enriches the payload with a `metadata` block (§5).
 */
export function ok(
  structured: Record<string, unknown>,
  text?: string,
  opts: OkOptions = {},
) {
  const metadata: ToolMeta = {
    tool: opts.tool ?? "unknown",
    toolVersion: opts.toolVersion ?? "1.0.0",
    schemaVersion: SCHEMA_VERSION,
    platformVersion: PLATFORM_VERSION,
    pipeline: opts.pipeline,
    generatedBy: "anusandhan-mcp",
    timestamp: new Date().toISOString(),
    executionTimeMs: opts.executionTimeMs ?? 0,
    source: opts.source ?? "mcp",
    requestId: newRequestId(),
    cacheHit: opts.cacheHit,
  };
  const enriched = { ...structured, metadata };
  return {
    content: [{ type: "text" as const, text: text ?? JSON.stringify(enriched, null, 2) }],
    structuredContent: enriched,
  };
}

// ---------------------------------------------------------------------------
// Unified error model (§8).
// ---------------------------------------------------------------------------
export interface McpErrorShape {
  code: string;
  message: string;
  retryable?: boolean;
  suggestedAction?: string;
  requestId: string;
  details?: Record<string, unknown>;
}

export function fail(
  codeOrMessage: string,
  messageOrOpts?: string | { retryable?: boolean; suggestedAction?: string; details?: Record<string, unknown> },
  maybeOpts?: { retryable?: boolean; suggestedAction?: string; details?: Record<string, unknown> },
) {
  // Support both fail("message") and fail("CODE", "message", opts).
  let code = "INTERNAL";
  let message = codeOrMessage;
  let opts: any = maybeOpts ?? {};
  if (typeof messageOrOpts === "string") {
    code = codeOrMessage;
    message = messageOrOpts;
  } else if (messageOrOpts && typeof messageOrOpts === "object") {
    opts = messageOrOpts;
  }
  const err: McpErrorShape = {
    code,
    message,
    retryable: opts.retryable ?? false,
    suggestedAction: opts.suggestedAction,
    requestId: newRequestId(),
    details: opts.details,
  };
  return {
    content: [{ type: "text" as const, text: JSON.stringify({ error: err }, null, 2) }],
    structuredContent: { error: err },
    isError: true,
  };
}

// ---------------------------------------------------------------------------
// Safe query helper — never let a missing table crash a tool.
// ---------------------------------------------------------------------------
export async function safe<F>(p: PromiseLike<any>, fallback: F): Promise<{ data: any } & F> {
  try {
    const res: any = await p;
    return { ...(fallback as any), ...(res ?? {}) };
  } catch {
    return fallback as any;
  }
}

// ---------------------------------------------------------------------------
// Observability (§10) — log every invocation to learning_events.
// ---------------------------------------------------------------------------
export async function logInvocation(
  ctx: ToolContext,
  toolName: string,
  input: Record<string, unknown>,
  extras: Record<string, unknown> = {},
): Promise<void> {
  try {
    const supabase = supabaseForUser(ctx);
    await supabase.from("learning_events").insert({
      user_id: ctx.getUserId(),
      event_type: "mcp_tool_invoked",
      surface: "mcp",
      payload: {
        tool: toolName,
        input,
        client_id: ctx.getClientId?.() ?? null,
        ...extras,
      },
    });
  } catch {
    // Observability must never break a tool call.
  }
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Tiny in-memory cache (§11) — per-worker, per-user, TTL-bounded.
// Cleared implicitly on cold start; explicit invalidation via `invalidateUser`.
// ---------------------------------------------------------------------------
type CacheEntry = { value: unknown; expiresAt: number };
const memoryCache = new Map<string, CacheEntry>();

export function cacheKey(userId: string, tool: string, input: Record<string, unknown> = {}) {
  return `${userId}:${tool}:${JSON.stringify(input)}`;
}

export function cacheGet<T>(key: string): T | null {
  const hit = memoryCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt < Date.now()) {
    memoryCache.delete(key);
    return null;
  }
  return hit.value as T;
}

export function cacheSet(key: string, value: unknown, ttlSeconds = 60) {
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
}

export function invalidateUser(userId: string) {
  for (const k of memoryCache.keys()) if (k.startsWith(`${userId}:`)) memoryCache.delete(k);
}

// ---------------------------------------------------------------------------
// Reliability helpers — retry, timeout, request-dedup, circuit breaker,
// idempotency. Additive: existing tools don't have to adopt.
// ---------------------------------------------------------------------------
export async function withTimeout<T>(p: Promise<T>, ms: number, label = "op"): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const timer = new Promise<never>((_, rej) => { t = setTimeout(() => rej(new Error(`${label} timeout after ${ms}ms`)), ms); });
  try { return await Promise.race([p, timer]); } finally { if (t) clearTimeout(t); }
}

export async function withRetry<T>(fn: () => Promise<T>, opts: { attempts?: number; baseMs?: number } = {}): Promise<T> {
  const attempts = opts.attempts ?? 3; const baseMs = opts.baseMs ?? 150;
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try { return await fn(); }
    catch (e) { lastErr = e; if (i < attempts - 1) await new Promise((r) => setTimeout(r, baseMs * Math.pow(2, i))); }
  }
  throw lastErr;
}

// In-flight de-duplication: identical concurrent calls share one promise.
const inflight = new Map<string, Promise<unknown>>();
export function dedupe<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const p = fn().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

// Simple circuit breaker per key.
type Breaker = { failures: number; openedAt: number };
const breakers = new Map<string, Breaker>();
export function breakerAllow(key: string, cooldownMs = 30_000, threshold = 5): boolean {
  const b = breakers.get(key); if (!b) return true;
  if (b.failures < threshold) return true;
  if (Date.now() - b.openedAt > cooldownMs) { breakers.delete(key); return true; }
  return false;
}
export function breakerRecord(key: string, ok: boolean) {
  const b = breakers.get(key) ?? { failures: 0, openedAt: 0 };
  if (ok) { breakers.delete(key); return; }
  b.failures++; if (b.failures >= 5 && b.openedAt === 0) b.openedAt = Date.now();
  breakers.set(key, b);
}

// Idempotency: cache a write result for a client-provided key.
export function idempotent<T>(key: string, ttlSeconds: number, fn: () => Promise<T>): Promise<T> {
  const hit = cacheGet<T>(`idem:${key}`);
  if (hit) return Promise.resolve(hit);
  return fn().then((v) => { cacheSet(`idem:${key}`, v, ttlSeconds); return v; });
}

// Runtime stats — surfaced by system_statistics/health_check.
export function runtimeStats() {
  return {
    cacheSize: memoryCache.size,
    inflight: inflight.size,
    openBreakers: [...breakers.values()].filter((b) => b.openedAt > 0).length,
  };
}

