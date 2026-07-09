export type SchedulerTrigger = "cron" | "webhook" | "manual" | "priority" | "nightly" | "emergency";

export interface ScheduledJob {
  id: string;
  sourceId: string;
  trigger: SchedulerTrigger;
  priority: number;
  attempts: number;
  maxAttempts: number;
  nextRunAt: number;
  payload?: unknown;
}

export class SyncScheduler {
  private queue: ScheduledJob[] = [];
  private inFlight = new Set<string>();

  enqueue(job: Omit<ScheduledJob, "id" | "attempts"> & { id?: string; attempts?: number }): ScheduledJob {
    const full: ScheduledJob = {
      id: job.id ?? crypto.randomUUID(),
      attempts: job.attempts ?? 0,
      ...job,
    };
    this.queue.push(full);
    this.queue.sort((a, b) => b.priority - a.priority || a.nextRunAt - b.nextRunAt);
    return full;
  }

  dequeueReady(now = Date.now()): ScheduledJob | null {
    const idx = this.queue.findIndex(
      (j) => j.nextRunAt <= now && !this.inFlight.has(j.id),
    );
    if (idx === -1) return null;
    const [job] = this.queue.splice(idx, 1);
    this.inFlight.add(job.id);
    return job;
  }

  complete(id: string) {
    this.inFlight.delete(id);
  }

  retry(job: ScheduledJob, backoffMs = 5000) {
    this.inFlight.delete(job.id);
    if (job.attempts + 1 >= job.maxAttempts) return null;
    return this.enqueue({
      ...job,
      attempts: job.attempts + 1,
      nextRunAt: Date.now() + backoffMs * Math.pow(2, job.attempts),
    });
  }

  pending(): ScheduledJob[] {
    return [...this.queue];
  }
}
