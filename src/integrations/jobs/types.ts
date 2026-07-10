/**
 * Job framework types (Prompt 21.7).
 */

export type JobStatus =
  | "pending"
  | "scheduled"
  | "running"
  | "completed"
  | "failed"
  | "dead"
  | "cancelled";

export interface JobHandlerContext<T> {
  jobId: string;
  attempt: number;
  data: T;
}

export type JobHandler<T = unknown> = (ctx: JobHandlerContext<T>) => Promise<unknown> | unknown;

export interface JobDefinition<T = unknown> {
  type: string;
  handler: JobHandler<T>;
  maxAttempts?: number;
  backoffMs?: number;
  timeoutMs?: number;
}

export interface JobRecord<T = unknown> {
  id: string;
  type: string;
  data: T;
  idempotencyKey?: string;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  runAt: string;
  createdAt: string;
  updatedAt: string;
  lastError?: string;
  correlationId?: string;
}
