/**
 * Job worker + scheduler (Prompt 21.7).
 *
 * `runReadyJobs` executes every ready job once — invoke it from a cron ping
 * (`/api/public/hooks/*`) or from an in-request tick. Failures reschedule
 * with exponential backoff until `maxAttempts` is exhausted, at which point
 * the job is moved to the dead-letter store.
 */

import type { JobDefinition, JobRecord } from "./types";
import { dequeueReady, updateJob } from "./queue";
import { DEFAULT_RETRY, nextRunAt } from "./retry";
import { moveToDeadLetter } from "./dead-letter";
import { logger } from "@/integrations/logging/logger";

const registry = new Map<string, JobDefinition>();
const workerStats = { executed: 0, succeeded: 0, failed: 0, retried: 0, dead: 0 };

export function registerJob<T>(def: JobDefinition<T>): void {
  registry.set(def.type, def as JobDefinition);
}

export function listRegisteredJobs(): string[] {
  return [...registry.keys()];
}

async function withTimeout<T>(promise: Promise<T>, ms?: number): Promise<T> {
  if (!ms) return promise;
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`job timeout after ${ms}ms`)), ms);
    promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

export async function runJobOnce(job: JobRecord): Promise<void> {
  const def = registry.get(job.type);
  if (!def) {
    updateJob(job.id, { status: "failed", lastError: `no handler for ${job.type}` });
    moveToDeadLetter(job, `no handler for ${job.type}`);
    workerStats.dead += 1;
    return;
  }
  updateJob(job.id, { status: "running", attempts: job.attempts + 1 });
  workerStats.executed += 1;
  try {
    await withTimeout(
      Promise.resolve(def.handler({ jobId: job.id, attempt: job.attempts + 1, data: job.data })),
      def.timeoutMs,
    );
    updateJob(job.id, { status: "completed" });
    workerStats.succeeded += 1;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const attemptsNext = job.attempts + 1;
    const maxAttempts = def.maxAttempts ?? job.maxAttempts ?? DEFAULT_RETRY.maxAttempts;
    if (attemptsNext >= maxAttempts) {
      updateJob(job.id, { status: "failed", lastError: message });
      moveToDeadLetter({ ...job, attempts: attemptsNext }, message);
      workerStats.dead += 1;
      logger.warn("job.dead", { type: job.type, error: message });
    } else {
      updateJob(job.id, {
        status: "scheduled",
        lastError: message,
        runAt: nextRunAt({ ...DEFAULT_RETRY, baseMs: def.backoffMs ?? DEFAULT_RETRY.baseMs }, attemptsNext),
      });
      workerStats.retried += 1;
    }
    workerStats.failed += 1;
  }
}

export async function runReadyJobs(limit = 25): Promise<{ processed: number }> {
  const ready = dequeueReady().slice(0, limit);
  for (const job of ready) await runJobOnce(job);
  return { processed: ready.length };
}

export function workerCounters() {
  return { ...workerStats };
}

export function __resetWorkerForTesting(): void {
  registry.clear();
  workerStats.executed = 0;
  workerStats.succeeded = 0;
  workerStats.failed = 0;
  workerStats.retried = 0;
  workerStats.dead = 0;
}
