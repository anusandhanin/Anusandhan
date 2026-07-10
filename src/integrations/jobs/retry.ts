/**
 * Exponential backoff with jitter (Prompt 21.7).
 */

export function backoffMs(attempt: number, base = 500, cap = 60_000): number {
  const exp = Math.min(cap, base * 2 ** Math.max(0, attempt - 1));
  const jitter = Math.floor(Math.random() * (exp / 3));
  return exp + jitter;
}

export interface RetryPolicy {
  maxAttempts: number;
  baseMs: number;
  capMs: number;
}

export const DEFAULT_RETRY: RetryPolicy = { maxAttempts: 5, baseMs: 500, capMs: 60_000 };

export function nextRunAt(policy: RetryPolicy, attempt: number, from = Date.now()): string {
  return new Date(from + backoffMs(attempt, policy.baseMs, policy.capMs)).toISOString();
}
