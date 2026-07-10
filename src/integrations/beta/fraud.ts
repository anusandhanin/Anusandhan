/**
 * Fraud detection helpers (P22.1).
 *
 * Utilities used across waitlist joins, invite redemptions, and referrals.
 * All hashing uses Web Crypto so it works on Workers. Never stores raw IPs
 * or device identifiers — only opaque hashes.
 */

const encoder = new TextEncoder();

export async function hashIdentifier(input: string, salt = "beta-v1"): Promise<string> {
  const data = encoder.encode(`${salt}:${input}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, "0");
  return hex;
}

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com",
  "10minutemail.com",
  "tempmail.com",
  "guerrillamail.com",
  "trashmail.com",
  "yopmail.com",
  "getnada.com",
]);

export function isDisposableEmail(email: string): boolean {
  const at = email.lastIndexOf("@");
  if (at === -1) return false;
  const domain = email.slice(at + 1).toLowerCase();
  return DISPOSABLE_DOMAINS.has(domain);
}

/** Very small in-memory rate limiter keyed by any string. */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfterMs: number } {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterMs: 0 };
  }
  if (b.count >= limit) return { allowed: false, retryAfterMs: b.resetAt - now };
  b.count += 1;
  return { allowed: true, retryAfterMs: 0 };
}

export function __resetFraudForTesting(): void {
  buckets.clear();
}
