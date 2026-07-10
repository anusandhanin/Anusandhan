/**
 * Scheduler helpers (Prompt 21.7).
 *
 * Thin wrapper around `enqueue` for one-shot delayed jobs and recurring
 * schedules. Recurring jobs re-enqueue themselves after completion.
 */

import { enqueue } from "./queue";
import type { EnqueueInput } from "./queue";

export function scheduleAt<T>(runAt: Date, input: Omit<EnqueueInput<T>, "runAt">) {
  return enqueue({ ...input, runAt: runAt.toISOString() });
}

export function scheduleIn<T>(delayMs: number, input: Omit<EnqueueInput<T>, "runAt">) {
  return scheduleAt(new Date(Date.now() + delayMs), input);
}

export interface RecurringSchedule {
  key: string;
  everyMs: number;
  nextAt: string;
  input: Omit<EnqueueInput<unknown>, "runAt">;
}

const recurring = new Map<string, RecurringSchedule>();

export function scheduleRecurring(key: string, everyMs: number, input: Omit<EnqueueInput<unknown>, "runAt">): RecurringSchedule {
  const next: RecurringSchedule = {
    key,
    everyMs,
    nextAt: new Date(Date.now() + everyMs).toISOString(),
    input,
  };
  recurring.set(key, next);
  return next;
}

export function tickRecurring(now = Date.now()): number {
  let fired = 0;
  for (const r of recurring.values()) {
    if (new Date(r.nextAt).getTime() <= now) {
      enqueue({ ...r.input, runAt: new Date(now).toISOString() });
      r.nextAt = new Date(now + r.everyMs).toISOString();
      fired += 1;
    }
  }
  return fired;
}

export function listRecurring(): RecurringSchedule[] {
  return [...recurring.values()];
}

export function __resetSchedulerForTesting(): void {
  recurring.clear();
}
