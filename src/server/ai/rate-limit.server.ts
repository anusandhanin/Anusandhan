// In-memory token bucket per user. Per-worker only — fine as a development
// safeguard against runaway usage. Replace with a Redis/Upstash bucket
// before production scale.

import { AIError } from "./errors.server";

type Bucket = { tokens: number; resetAt: number; dayTokens: number; dayResetAt: number };

const BUCKETS = new Map<string, Bucket>();
const PER_MIN = 20;
const PER_DAY = 200;

export function checkRateLimit(userId: string) {
  const now = Date.now();
  let b = BUCKETS.get(userId);
  if (!b) {
    b = { tokens: PER_MIN, resetAt: now + 60_000, dayTokens: PER_DAY, dayResetAt: now + 86_400_000 };
    BUCKETS.set(userId, b);
  }
  if (now > b.resetAt) {
    b.tokens = PER_MIN;
    b.resetAt = now + 60_000;
  }
  if (now > b.dayResetAt) {
    b.dayTokens = PER_DAY;
    b.dayResetAt = now + 86_400_000;
  }
  if (b.dayTokens <= 0) {
    throw new AIError("rate_limited", "Daily AI usage limit reached. Please try again tomorrow.", 429);
  }
  if (b.tokens <= 0) {
    const secs = Math.ceil((b.resetAt - now) / 1000);
    throw new AIError("rate_limited", `You're sending requests too quickly. Try again in ${secs}s.`, 429);
  }
  b.tokens -= 1;
  b.dayTokens -= 1;
}
