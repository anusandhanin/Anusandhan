/**
 * Resilience utilities — timeout, retry, bulkhead, cancellation.
 */
export async function withTimeout<T>(p: Promise<T> | T, ms: number, label = "operation"): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    Promise.resolve(p)
      .then((v) => {
        clearTimeout(t);
        resolve(v);
      })
      .catch((e) => {
        clearTimeout(t);
        reject(e);
      });
  });
}

export type RetryOpts = {
  attempts: number;
  base_delay_ms: number;
  max_delay_ms?: number;
  shouldRetry?: (err: unknown) => boolean;
};

export async function retry<T>(fn: () => Promise<T> | T, opts: RetryOpts): Promise<T> {
  let lastErr: unknown;
  for (let a = 1; a <= opts.attempts; a++) {
    try {
      return await fn();
    } catch (e) {
      lastErr = e;
      if (opts.shouldRetry && !opts.shouldRetry(e)) throw e;
      if (a === opts.attempts) break;
      let delay = opts.base_delay_ms * 2 ** (a - 1);
      if (opts.max_delay_ms) delay = Math.min(delay, opts.max_delay_ms);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastErr;
}

/** Bulkhead: bound the number of concurrent executions in a partition. */
export class Bulkhead {
  private active = 0;
  private queue: Array<() => void> = [];
  constructor(public readonly name: string, private readonly max = 10) {}
  async exec<T>(fn: () => Promise<T> | T): Promise<T> {
    if (this.active >= this.max) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    this.active++;
    try {
      return await fn();
    } finally {
      this.active--;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}

export type Cancellable = { signal: AbortSignal; cancel: () => void };
export function makeCancellable(): Cancellable {
  const c = new AbortController();
  return { signal: c.signal, cancel: () => c.abort() };
}

export async function withFallback<T>(
  primary: () => Promise<T> | T,
  fallback: () => Promise<T> | T,
): Promise<T> {
  try {
    return await primary();
  } catch {
    return await fallback();
  }
}
