import type { PerformanceOptimizationEngine } from "./performance-engine";

/**
 * Lightweight periodic scheduler that runs the optimization pass at a fixed
 * cadence. Additive; consumers wire it in explicitly. Uses portable timers.
 */
export class OptimizationScheduler {
  private handle: ReturnType<typeof setInterval> | null = null;

  constructor(
    private engine: PerformanceOptimizationEngine,
    private intervalMs = 60_000,
  ) {}

  start(pass: (engine: PerformanceOptimizationEngine) => void | Promise<void>) {
    if (this.handle) return;
    this.handle = setInterval(() => {
      Promise.resolve(pass(this.engine)).catch(() => {
        /* pass errors are swallowed to keep the scheduler alive */
      });
    }, this.intervalMs);
  }

  stop() {
    if (this.handle) {
      clearInterval(this.handle);
      this.handle = null;
    }
  }
}
