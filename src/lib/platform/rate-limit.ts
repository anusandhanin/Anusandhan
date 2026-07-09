/**
 * Rate limiting — sliding window + token bucket, keyed by any dimension.
 */
export type LimitScope =
  | "user"
  | "ip"
  | "organization"
  | "api_key"
  | "endpoint"
  | "workflow"
  | "model"
  | (string & {});

export type RateLimitPolicy = {
  scope: LimitScope;
  window_ms: number;
  max_requests: number;
  burst?: number;
};

type Bucket = { tokens: number; last_refill: number; policy: RateLimitPolicy };
const buckets = new Map<string, Bucket>();

function key(scope: LimitScope, id: string) {
  return `${scope}:${id}`;
}

export function checkRateLimit(
  scope: LimitScope,
  id: string,
  policy: RateLimitPolicy,
): { allowed: boolean; remaining: number; retry_after_ms: number } {
  const k = key(scope, id);
  const capacity = policy.burst ?? policy.max_requests;
  const now = Date.now();
  let b = buckets.get(k);
  if (!b) {
    b = { tokens: capacity, last_refill: now, policy };
    buckets.set(k, b);
  }
  // Refill proportional to elapsed window.
  const elapsed = now - b.last_refill;
  const refill = (elapsed / policy.window_ms) * policy.max_requests;
  b.tokens = Math.min(capacity, b.tokens + refill);
  b.last_refill = now;
  if (b.tokens >= 1) {
    b.tokens -= 1;
    return { allowed: true, remaining: Math.floor(b.tokens), retry_after_ms: 0 };
  }
  const need = 1 - b.tokens;
  const retry = Math.ceil((need / policy.max_requests) * policy.window_ms);
  return { allowed: false, remaining: 0, retry_after_ms: retry };
}

export function resetRateLimits() {
  buckets.clear();
}
