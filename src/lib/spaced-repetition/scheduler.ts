/**
 * Spaced Repetition — pluggable scheduling.
 *
 * Two strategies ship out of the box: `SM2Scheduler` (compatible with the
 * classic SuperMemo 2 algorithm) and `AdaptiveScheduler` (uses the memory
 * model to target a desired retention level). Callers register a
 * strategy per user/deck; new algorithms can slot in without changing
 * callers.
 */

import {
  defaultMemoryState,
  gradeToScore,
  updateMemory,
  type Grade,
  type MemoryState,
} from "./memory-model";

export type ScheduleInput = {
  memory: MemoryState;
  grade: Grade;
  now?: Date;
  /** Target retention (0..1). Adaptive strategies use this. Default 0.9. */
  target_retention?: number;
};

export type ScheduleOutput = {
  next_memory: MemoryState;
  interval_days: number;
  due_at: string;
  lapsed: boolean;
};

export interface Scheduler {
  readonly id: string;
  schedule(input: ScheduleInput): ScheduleOutput;
  initialState(): MemoryState;
}

function daysToISO(days: number, from: Date): string {
  return new Date(from.getTime() + days * 86_400_000).toISOString();
}

/** SuperMemo-2 compatible. Keeps existing decks migratable. */
export class SM2Scheduler implements Scheduler {
  readonly id = "sm2";
  initialState(): MemoryState { return defaultMemoryState(); }

  schedule({ memory, grade, now = new Date() }: ScheduleInput): ScheduleOutput {
    const q = grade === "again" ? 1 : grade === "hard" ? 3 : grade === "good" ? 4 : 5;
    const lapsed = q < 3;
    // SM-2 uses "ease factor"; we derive it from difficulty.
    const ease = Math.max(1.3, Math.min(3.0, 2.5 - memory.difficulty));
    let interval: number;
    let reps = memory.reps;
    if (lapsed) { reps = 0; interval = 1; }
    else {
      reps += 1;
      if (reps === 1) interval = 1;
      else if (reps === 2) interval = 6;
      else interval = Math.round(memory.stability * ease);
    }
    const next: MemoryState = {
      ...memory,
      stability: interval,
      difficulty: Math.max(0, Math.min(1, memory.difficulty + (lapsed ? 0.2 : -0.05))),
      reps,
      lapses: lapsed ? memory.lapses + 1 : memory.lapses,
      last_reviewed_at: now.toISOString(),
      last_grade: grade,
      velocity: interval - memory.stability,
    };
    return { next_memory: next, interval_days: interval, due_at: daysToISO(interval, now), lapsed };
  }
}

/** Adaptive: solve `R(t) = target` for the desired next-review interval. */
export class AdaptiveScheduler implements Scheduler {
  readonly id = "adaptive";
  initialState(): MemoryState { return defaultMemoryState(); }

  schedule({ memory, grade, now = new Date(), target_retention }: ScheduleInput): ScheduleOutput {
    const next = updateMemory(memory, grade, now);
    const target = Math.max(0.5, Math.min(0.99, target_retention ?? 0.9));
    // R(t) = exp(-t / stability) → t = -stability * ln(target)
    const raw = -next.stability * Math.log(target);
    const score = gradeToScore(grade);
    const difficultyPenalty = 1 - Math.max(0, next.difficulty - 0.3) * 0.5;
    const interval = Math.max(1, Math.round(raw * difficultyPenalty * (score >= 0.7 ? 1 : 0.6)));
    const lapsed = score < 0.4;
    return { next_memory: next, interval_days: interval, due_at: daysToISO(interval, now), lapsed };
  }
}

const REGISTRY = new Map<string, Scheduler>();
REGISTRY.set(new SM2Scheduler().id, new SM2Scheduler());
REGISTRY.set(new AdaptiveScheduler().id, new AdaptiveScheduler());

export function getScheduler(id: string = "adaptive"): Scheduler {
  return REGISTRY.get(id) ?? REGISTRY.get("adaptive")!;
}

export function registerScheduler(s: Scheduler): void {
  REGISTRY.set(s.id, s);
}

export function listSchedulers(): Scheduler[] {
  return [...REGISTRY.values()];
}
