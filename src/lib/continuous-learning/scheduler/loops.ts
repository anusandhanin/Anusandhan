import type { LoopCadence } from "../shared/types";

export interface ScheduleHandle {
  cadence: LoopCadence;
  stop: () => void;
}

const CADENCE_MS: Record<LoopCadence, number> = {
  daily: 24 * 60 * 60 * 1000,
  weekly: 7 * 24 * 60 * 60 * 1000,
  monthly: 30 * 24 * 60 * 60 * 1000,
  quarterly: 90 * 24 * 60 * 60 * 1000,
};

export class LearningScheduler {
  private handles: Array<{ cadence: LoopCadence; timer: ReturnType<typeof setInterval> }> = [];

  schedule(cadence: LoopCadence, run: () => Promise<void> | void): ScheduleHandle {
    const timer = setInterval(() => void run(), CADENCE_MS[cadence]);
    this.handles.push({ cadence, timer });
    return {
      cadence,
      stop: () => {
        clearInterval(timer);
        this.handles = this.handles.filter((h) => h.timer !== timer);
      },
    };
  }

  stopAll() {
    for (const h of this.handles) clearInterval(h.timer);
    this.handles = [];
  }
}
