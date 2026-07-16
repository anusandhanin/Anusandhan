/**
 * RC6 — Background intelligence scheduler.
 *
 * Lightweight, non-blocking task registry. Every background job
 * (mastery refresh, stale revision detection, duplicate concept
 * merge, missing relationship discovery, recommendation refresh)
 * registers here with a due-cadence and a runner. A host process
 * (server tick or client idle loop) invokes `runDueJobs`. Jobs are
 * pure functions returning a summary; they never block UI.
 */

export type BackgroundJobKind =
  | "refresh_mastery"
  | "update_recommendations"
  | "detect_stale_revision"
  | "merge_duplicate_concepts"
  | "detect_missing_relationships";

export type BackgroundJobResult = {
  kind: BackgroundJobKind;
  ranAt: string;
  durationMs: number;
  affected: number;
  notes?: string;
};

export type BackgroundJob = {
  kind: BackgroundJobKind;
  cadenceMs: number;
  runner: () => Promise<Omit<BackgroundJobResult, "kind" | "ranAt" | "durationMs">> | Omit<BackgroundJobResult, "kind" | "ranAt" | "durationMs">;
  lastRunAt?: number;
};

const jobs = new Map<BackgroundJobKind, BackgroundJob>();
const history: BackgroundJobResult[] = [];

export function registerBackgroundJob(job: BackgroundJob): void {
  jobs.set(job.kind, { ...job });
}

export function listBackgroundJobs(): BackgroundJob[] {
  return Array.from(jobs.values());
}

export function backgroundJobHistory(limit = 25): BackgroundJobResult[] {
  return history.slice(-limit).reverse();
}

export async function runDueJobs(now = Date.now()): Promise<BackgroundJobResult[]> {
  const ran: BackgroundJobResult[] = [];
  for (const job of jobs.values()) {
    if (job.lastRunAt && now - job.lastRunAt < job.cadenceMs) continue;
    const startedAt = performance.now();
    try {
      const summary = await job.runner();
      const result: BackgroundJobResult = {
        kind: job.kind,
        ranAt: new Date(now).toISOString(),
        durationMs: Math.round(performance.now() - startedAt),
        affected: summary.affected,
        notes: summary.notes,
      };
      history.push(result);
      ran.push(result);
      job.lastRunAt = now;
    } catch (err) {
      const result: BackgroundJobResult = {
        kind: job.kind,
        ranAt: new Date(now).toISOString(),
        durationMs: Math.round(performance.now() - startedAt),
        affected: 0,
        notes: `error: ${(err as Error).message}`,
      };
      history.push(result);
      ran.push(result);
      job.lastRunAt = now;
    }
  }
  return ran;
}

export function _resetBackgroundForTests(): void {
  jobs.clear();
  history.length = 0;
}
