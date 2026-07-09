export type JobKind = "ingest" | "ocr" | "extract" | "embed" | "relate" | "evaluate" | "publish";
export type JobStatus = "queued" | "running" | "succeeded" | "failed" | "dead";

export interface Job<T = unknown> {
  id: string;
  kind: JobKind;
  payload: T;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export type Handler<T> = (payload: T) => Promise<void>;

export class JobQueue {
  private jobs: Job<unknown>[] = [];
  private dlq: Job<unknown>[] = [];
  private handlers = new Map<JobKind, Handler<unknown>>();
  private seq = 0;
  private running = false;

  register<T>(kind: JobKind, handler: Handler<T>) {
    this.handlers.set(kind, handler as Handler<unknown>);
  }

  enqueue<T>(kind: JobKind, payload: T, maxAttempts = 3): Job<T> {
    const job: Job<T> = {
      id: `job_${++this.seq}`, kind, payload, status: "queued", attempts: 0,
      maxAttempts, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    this.jobs.push(job as Job<unknown>);
    return job;
  }

  async drain(): Promise<{ processed: number; dead: number }> {
    if (this.running) throw new Error("queue already draining");
    this.running = true;
    let processed = 0;
    try {
      while (this.jobs.length) {
        const job = this.jobs.shift()!;
        job.status = "running"; job.attempts++;
        const handler = this.handlers.get(job.kind);
        if (!handler) { job.status = "failed"; job.error = "no handler"; this.dlq.push(job); continue; }
        try {
          await handler(job.payload);
          job.status = "succeeded"; processed++;
        } catch (e) {
          job.error = e instanceof Error ? e.message : String(e);
          if (job.attempts < job.maxAttempts) { job.status = "queued"; this.jobs.push(job); }
          else { job.status = "dead"; this.dlq.push(job); }
        } finally {
          job.updatedAt = new Date().toISOString();
        }
      }
    } finally { this.running = false; }
    return { processed, dead: this.dlq.length };
  }

  deadLetter() { return [...this.dlq]; }
  pending() { return [...this.jobs]; }
}
