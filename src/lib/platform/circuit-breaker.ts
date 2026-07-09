/**
 * Circuit breaker with closed / open / half-open states.
 */
export type BreakerState = "closed" | "open" | "half_open";

export type BreakerOptions = {
  failure_threshold: number;
  reset_timeout_ms: number;
  half_open_max_calls: number;
};

export class CircuitBreaker {
  private failures = 0;
  private state: BreakerState = "closed";
  private nextAttempt = 0;
  private halfOpenCalls = 0;
  constructor(
    public readonly name: string,
    private readonly opts: BreakerOptions = {
      failure_threshold: 5,
      reset_timeout_ms: 30_000,
      half_open_max_calls: 3,
    },
  ) {}

  status(): BreakerState {
    if (this.state === "open" && Date.now() >= this.nextAttempt) {
      this.state = "half_open";
      this.halfOpenCalls = 0;
    }
    return this.state;
  }

  async exec<T>(fn: () => Promise<T> | T, fallback?: () => Promise<T> | T): Promise<T> {
    const s = this.status();
    if (s === "open") {
      if (fallback) return fallback();
      throw new Error(`Circuit "${this.name}" is open`);
    }
    if (s === "half_open" && this.halfOpenCalls >= this.opts.half_open_max_calls) {
      if (fallback) return fallback();
      throw new Error(`Circuit "${this.name}" half-open at capacity`);
    }
    if (s === "half_open") this.halfOpenCalls++;
    try {
      const v = await fn();
      this.onSuccess();
      return v;
    } catch (e) {
      this.onFailure();
      if (fallback) return fallback();
      throw e;
    }
  }

  private onSuccess() {
    this.failures = 0;
    this.state = "closed";
    this.halfOpenCalls = 0;
  }
  private onFailure() {
    this.failures++;
    if (this.failures >= this.opts.failure_threshold) {
      this.state = "open";
      this.nextAttempt = Date.now() + this.opts.reset_timeout_ms;
    }
  }
}

const registry = new Map<string, CircuitBreaker>();
export function getBreaker(name: string, opts?: BreakerOptions): CircuitBreaker {
  let b = registry.get(name);
  if (!b) {
    b = new CircuitBreaker(name, opts);
    registry.set(name, b);
  }
  return b;
}
export function listBreakers(): CircuitBreaker[] {
  return [...registry.values()];
}
