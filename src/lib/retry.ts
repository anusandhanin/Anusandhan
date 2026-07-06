// Small shared reliability helpers for AI pipelines.
// - retryWithTimeout: retry an async op with exponential backoff + per-attempt timeout.
// - friendlyError: turn raw errors into safe, user-facing copy (never leak stack traces).

export type RetryOptions = {
  retries?: number;        // default 2 (=> up to 3 attempts)
  timeoutMs?: number;      // default 45_000
  baseDelayMs?: number;    // default 800
  onAttempt?: (attempt: number, err?: unknown) => void;
  shouldRetry?: (err: unknown) => boolean;
};

const DEFAULT_SHOULD_RETRY = (err: unknown) => {
  const msg = String((err as any)?.message ?? err ?? "").toLowerCase();
  // Don't retry auth / validation / quota errors — waste of credits.
  if (msg.includes("unauthorized") || msg.includes("forbidden")) return false;
  if (msg.includes("402") || msg.includes("credits")) return false;
  if (msg.includes("invalid") || msg.includes("validation")) return false;
  return true;
};

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Timed out after ${Math.round(ms / 1000)}s`)), ms);
    p.then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); },
    );
  });
}

export async function retryWithTimeout<T>(
  op: () => Promise<T>,
  opts: RetryOptions = {},
): Promise<T> {
  const retries = opts.retries ?? 2;
  const timeoutMs = opts.timeoutMs ?? 45_000;
  const base = opts.baseDelayMs ?? 800;
  const shouldRetry = opts.shouldRetry ?? DEFAULT_SHOULD_RETRY;

  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      opts.onAttempt?.(attempt);
      return await withTimeout(op(), timeoutMs);
    } catch (err) {
      lastErr = err;
      opts.onAttempt?.(attempt, err);
      if (attempt === retries || !shouldRetry(err)) break;
      const jitter = Math.random() * 250;
      await new Promise((r) => setTimeout(r, base * Math.pow(2, attempt) + jitter));
    }
  }
  throw lastErr;
}

/** Map any error into a friendly, non-technical sentence for end users. */
export function toFriendlyMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  const msg = String((err as any)?.message ?? err ?? "").toLowerCase();
  if (!msg) return fallback;
  if (msg.includes("timed out")) return "This is taking longer than expected. Please try again.";
  if (msg.includes("429") || msg.includes("rate")) return "Raman is busy right now. Please retry in a moment.";
  if (msg.includes("402") || msg.includes("credits")) return "AI credits are exhausted. Please add credits and try again.";
  if (msg.includes("unauthorized") || msg.includes("forbidden")) return "Please sign in again to continue.";
  if (msg.includes("network") || msg.includes("fetch")) return "Network hiccup — please check your connection and retry.";
  if (msg.includes("empty") || msg.includes("couldn't")) return "Raman couldn't generate this right now. Please try again.";
  return fallback;
}
