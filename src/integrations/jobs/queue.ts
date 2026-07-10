/**
 * In-memory job queue (Prompt 21.7).
 *
 * Ordered by `runAt` — `dequeueReady()` returns jobs whose scheduled time
 * has passed. Idempotency keys deduplicate concurrent enqueues.
 */

import type { JobRecord } from "./types";

const jobs = new Map<string, JobRecord>();
const idempotency = new Map<string, string>();

export interface EnqueueInput<T = unknown> {
  type: string;
  data: T;
  runAt?: string;
  maxAttempts?: number;
  idempotencyKey?: string;
  correlationId?: string;
}

export function enqueue<T>(input: EnqueueInput<T>): JobRecord<T> {
  if (input.idempotencyKey) {
    const existing = idempotency.get(input.idempotencyKey);
    if (existing) return jobs.get(existing) as JobRecord<T>;
  }
  const now = new Date().toISOString();
  const job: JobRecord<T> = {
    id: crypto.randomUUID(),
    type: input.type,
    data: input.data,
    idempotencyKey: input.idempotencyKey,
    status: input.runAt && input.runAt > now ? "scheduled" : "pending",
    attempts: 0,
    maxAttempts: input.maxAttempts ?? 5,
    runAt: input.runAt ?? now,
    createdAt: now,
    updatedAt: now,
    correlationId: input.correlationId,
  };
  jobs.set(job.id, job as JobRecord);
  if (input.idempotencyKey) idempotency.set(input.idempotencyKey, job.id);
  return job;
}

export function getJob(id: string): JobRecord | undefined {
  return jobs.get(id);
}

export function cancelJob(id: string): boolean {
  const j = jobs.get(id);
  if (!j || j.status === "running" || j.status === "completed") return false;
  j.status = "cancelled";
  j.updatedAt = new Date().toISOString();
  return true;
}

export function dequeueReady(now = Date.now()): JobRecord[] {
  return [...jobs.values()]
    .filter((j) => (j.status === "pending" || j.status === "scheduled") && new Date(j.runAt).getTime() <= now)
    .sort((a, b) => a.runAt.localeCompare(b.runAt));
}

export function listJobs(filter?: { status?: JobRecord["status"]; type?: string }): JobRecord[] {
  return [...jobs.values()].filter((j) => {
    if (filter?.status && j.status !== filter.status) return false;
    if (filter?.type && j.type !== filter.type) return false;
    return true;
  });
}

export function queueStats() {
  const all = [...jobs.values()];
  const by = (s: JobRecord["status"]) => all.filter((j) => j.status === s).length;
  return {
    total: all.length,
    pending: by("pending"),
    scheduled: by("scheduled"),
    running: by("running"),
    completed: by("completed"),
    failed: by("failed"),
    cancelled: by("cancelled"),
  };
}

export function __resetQueueForTesting(): void {
  jobs.clear();
  idempotency.clear();
}

export function updateJob(id: string, patch: Partial<JobRecord>): JobRecord | undefined {
  const j = jobs.get(id);
  if (!j) return undefined;
  Object.assign(j, patch, { updatedAt: new Date().toISOString() });
  return j;
}
