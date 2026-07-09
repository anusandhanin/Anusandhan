/**
 * In-memory TTL cache + per-user sliding-window rate limiter.
 *
 * Both are process-local — sufficient for a single Worker instance and
 * for `runStudyFlow`-style deterministic tests. A distributed cache
 * (Redis/D1) can replace this behind the same interface later.
 */
const cacheStore = new Map<string, { value: unknown; expiresAt: number }>();
const CACHE_MAX = 500;

export function cacheGet<T>(key: string): T | undefined {
  const entry = cacheStore.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt < Date.now()) {
    cacheStore.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function cacheSet<T>(key: string, value: T, ttlMs: number): void {
  if (cacheStore.size >= CACHE_MAX) {
    const firstKey = cacheStore.keys().next().value;
    if (firstKey) cacheStore.delete(firstKey);
  }
  cacheStore.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function cacheClear(): void {
  cacheStore.clear();
}

const buckets = new Map<string, number[]>();

export interface RateLimit {
  windowMs: number;
  max: number;
}

export const DEFAULT_LIMIT: RateLimit = { windowMs: 60_000, max: 30 };

export function checkRateLimit(userId: string | undefined, limit: RateLimit = DEFAULT_LIMIT): void {
  if (!userId) return;
  const now = Date.now();
  const cutoff = now - limit.windowMs;
  const list = (buckets.get(userId) ?? []).filter((t) => t > cutoff);
  if (list.length >= limit.max) {
    const retryMs = limit.windowMs - (now - list[0]);
    const err = new Error(`rate_limited: retry in ${Math.ceil(retryMs / 1000)}s`);
    (err as Error & { code?: string; retryMs?: number }).code = "rate_limit";
    (err as Error & { retryMs?: number }).retryMs = retryMs;
    throw err;
  }
  list.push(now);
  buckets.set(userId, list);
}

export function resetRateLimits(): void {
  buckets.clear();
}
