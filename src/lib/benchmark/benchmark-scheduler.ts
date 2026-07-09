import type { BenchmarkRunner, RunRequest } from "./benchmark-runner";

export interface ScheduleOptions {
  intervalMs: number;
  request: RunRequest;
  onRun?: (outcome: Awaited<ReturnType<BenchmarkRunner["run"]>>) => void;
}

/** Lightweight in-process scheduler for periodic benchmark runs. */
export class BenchmarkScheduler {
  private timer: ReturnType<typeof setInterval> | null = null;
  constructor(private runner: BenchmarkRunner) {}

  start(opts: ScheduleOptions) {
    this.stop();
    const tick = async () => {
      const outcome = await this.runner.run(opts.request);
      opts.onRun?.(outcome);
    };
    this.timer = setInterval(() => void tick(), Math.max(1000, opts.intervalMs));
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
