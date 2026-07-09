import type { RetryDecision, RetryPolicy } from "./types";

export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  strategy: "exponential",
  max_attempts: 3,
  initial_delay_ms: 500,
  max_delay_ms: 30_000,
  jitter: true,
  provider_failover: false,
};

export function decideRetry(
  attempt: number,
  error: unknown,
  policy: RetryPolicy = DEFAULT_RETRY_POLICY,
): RetryDecision {
  if (attempt >= policy.max_attempts) {
    return { retry: false, reason: "max_attempts_exhausted" };
  }
  const msg = (error instanceof Error ? error.message : String(error ?? "")).toLowerCase();
  const nonRecoverable = [
    "invalid schema",
    "unsafe content",
    "broken reference",
    "hallucination",
    "forbidden",
    "unauthorized",
  ];
  if (nonRecoverable.some((k) => msg.includes(k))) {
    return { retry: false, reason: "non_recoverable" };
  }
  if (policy.retry_on && policy.retry_on.length > 0) {
    const matched = policy.retry_on.some((k) => msg.includes(k.toLowerCase()));
    if (!matched) return { retry: false, reason: "not_in_retry_on" };
  }
  const base = policy.initial_delay_ms;
  let delay = base;
  if (policy.strategy === "linear") delay = base * attempt;
  else if (policy.strategy === "exponential") delay = base * 2 ** (attempt - 1);
  else if (policy.strategy === "immediate") delay = 0;
  if (policy.max_delay_ms) delay = Math.min(delay, policy.max_delay_ms);
  if (policy.jitter) delay = Math.floor(delay * (0.5 + Math.random()));
  return { retry: true, delay_ms: delay, attempt: attempt + 1 };
}
