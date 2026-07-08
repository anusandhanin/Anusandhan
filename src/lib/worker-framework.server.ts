// Worker Framework — standardized background job runtime.
//
// Every worker in the platform uses this to get the same lifecycle
// (queued → leased → running → heartbeat → succeeded | failed | cancelled),
// heartbeat-based lease renewal, structured progress, failure
// classification, retry policy with exponential backoff + jitter, graceful
// cancellation, and metrics.
//
// Server-only. Import from other *.server.ts files or from route/server-fn
// handler bodies. Do NOT import at module scope of a *.functions.ts file.

export type FailureCategory =
  | "validation"
  | "network"
  | "ai_provider"
  | "rate_limit"
  | "storage"
  | "database"
  | "timeout"
  | "unknown";

const NON_RETRYABLE: ReadonlySet<FailureCategory> = new Set(["validation"]);

/** Best-effort classification from an unknown error. */
export function classifyFailure(err: unknown): FailureCategory {
  const msg = String((err as any)?.message ?? err ?? "").toLowerCase();
  const status = Number((err as any)?.status ?? (err as any)?.statusCode ?? 0);

  if (!msg) return "unknown";
  if (msg.includes("timed out") || msg.includes("timeout") || status === 408 || status === 504) return "timeout";
  if (msg.includes("rate") || status === 429) return "rate_limit";
  if (msg.includes("validation") || msg.includes("invalid") || msg.includes("zod") || status === 400 || status === 422) return "validation";
  if (msg.includes("ai gateway") || msg.includes("gateway ") || msg.includes("openai") || msg.includes("gemini") || msg.includes("anthropic")) return "ai_provider";
  if (msg.includes("storage") || msg.includes("bucket") || msg.includes("download failed") || msg.includes("upload")) return "storage";
  if (msg.includes("supabase") || msg.includes("pg") || msg.includes("relation ") || msg.includes("constraint") || msg.includes("duplicate key")) return "database";
  if (msg.includes("network") || msg.includes("fetch") || msg.includes("econn") || msg.includes("enotfound") || (status >= 500 && status < 600)) return "network";
  return "unknown";
}

export function isRetryable(cat: FailureCategory): boolean {
  return !NON_RETRYABLE.has(cat);
}

/** Exponential backoff + jitter, in ms. attempt is 1-indexed. */
export function computeBackoffMs(attempt: number, baseMs = 1_000, capMs = 5 * 60_000): number {
  const exp = Math.min(capMs, baseMs * Math.pow(2, Math.max(0, attempt - 1)));
  const jitter = Math.random() * (exp * 0.25);
  return Math.round(exp + jitter);
}

/** Structured error subclass callers may throw with metadata. */
export class WorkerError extends Error {
  category: FailureCategory;
  meta?: Record<string, unknown>;
  constructor(category: FailureCategory, message: string, meta?: Record<string, unknown>) {
    super(message);
    this.name = "WorkerError";
    this.category = category;
    this.meta = meta;
  }
}

export class CancelledError extends Error {
  constructor(message = "job cancelled") {
    super(message);
    this.name = "CancelledError";
  }
}

/** Redacts anything key-shaped from an object before writing to the DB. */
function safeMeta(input: Record<string, unknown> | undefined | null): Record<string, unknown> | null {
  if (!input) return null;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (typeof v === "string" && (k.toLowerCase().includes("key") || (v.length > 80 && /^[A-Za-z0-9_\-]{30,}$/.test(v)))) {
      out[k] = "[redacted]";
    } else if (v && typeof v === "object" && !Array.isArray(v)) {
      out[k] = safeMeta(v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------

export type JobHandle = {
  jobId: string;
  leaseToken: string;
  /** Renew the lease and push progress; returns false if cancellation requested. */
  heartbeat: (progress?: { percentage?: number; stageLabel?: string; estimatedRemainingSecs?: number }) => Promise<boolean>;
  /** Throws CancelledError if a cancellation was requested since last heartbeat. */
  checkpoint: () => Promise<void>;
  /** Number of heartbeats emitted (for metrics). */
  readonly heartbeatCount: () => number;
};

export type RunJobOptions<T> = {
  supabaseAdmin: any;
  workerName: string;
  jobId: string;
  leaseToken: string | null | undefined;
  attempts: number;
  maxAttempts: number;
  /** Time the row was created / scheduled (for queue_wait_ms). */
  scheduledAt: string | Date | null | undefined;
  handler: (handle: JobHandle) => Promise<T>;
  /** Auto-heartbeat interval; 0 disables. Defaults to 30s. */
  heartbeatMs?: number;
  /** Lease seconds already negotiated with lease_ingestion_jobs. */
  leaseSeconds?: number;
};

export type RunJobResult<T> =
  | { outcome: "succeeded"; result: T; executionMs: number; heartbeatCount: number }
  | { outcome: "failed"; error: string; category: FailureCategory; retryable: boolean; nextRetryDelayMs: number; executionMs: number; heartbeatCount: number }
  | { outcome: "cancelled"; executionMs: number; heartbeatCount: number };

/**
 * Wrap a stage handler with the full worker lifecycle. The caller is
 * responsible for having leased the job via lease_ingestion_jobs and for
 * persisting the final row state afterwards using the returned outcome.
 */
export async function runJob<T>(opts: RunJobOptions<T>): Promise<RunJobResult<T>> {
  const {
    supabaseAdmin, workerName, jobId, leaseToken, attempts, maxAttempts,
    scheduledAt, handler,
  } = opts;
  const heartbeatMs = opts.heartbeatMs ?? 30_000;
  const startedAt = Date.now();
  const scheduledMs = scheduledAt ? new Date(scheduledAt).getTime() : startedAt;
  const queueWaitMs = Math.max(0, startedAt - scheduledMs);
  let cancelled = false;
  let hbCount = 0;

  async function pushHeartbeat(progress?: {
    percentage?: number; stageLabel?: string; estimatedRemainingSecs?: number;
  }): Promise<boolean> {
    if (!leaseToken) return true;
    hbCount += 1;
    const { data, error } = await supabaseAdmin.rpc("heartbeat_ingestion_job", {
      _job_id: jobId,
      _lease_token: leaseToken,
      _percentage: progress?.percentage ?? null,
      _stage_label: progress?.stageLabel ?? null,
      _estimated_remaining_secs: progress?.estimatedRemainingSecs ?? null,
    });
    if (error) return true; // don't cancel work because a heartbeat write failed
    const alive = data !== false;
    if (!alive) cancelled = true;
    return alive;
  }

  const handle: JobHandle = {
    jobId,
    leaseToken: leaseToken ?? "",
    heartbeat: pushHeartbeat,
    checkpoint: async () => {
      if (cancelled) throw new CancelledError();
      // Only ping if we haven't sent one recently.
      if (Date.now() - lastHb > heartbeatMs / 2) {
        await pushHeartbeat();
        lastHb = Date.now();
      }
      if (cancelled) throw new CancelledError();
    },
    heartbeatCount: () => hbCount,
  };

  let lastHb = Date.now();
  const timer =
    heartbeatMs > 0
      ? setInterval(() => {
          pushHeartbeat().finally(() => { lastHb = Date.now(); });
        }, heartbeatMs)
      : null;

  try {
    const result = await handler(handle);
    if (cancelled) {
      await recordMetric(supabaseAdmin, {
        worker_name: workerName, job_id: jobId, outcome: "cancelled",
        queue_wait_ms: queueWaitMs, execution_ms: Date.now() - startedAt,
        heartbeat_count: hbCount, retry_count: attempts,
      });
      return { outcome: "cancelled", executionMs: Date.now() - startedAt, heartbeatCount: hbCount };
    }
    const executionMs = Date.now() - startedAt;
    await recordMetric(supabaseAdmin, {
      worker_name: workerName, job_id: jobId, outcome: "succeeded",
      queue_wait_ms: queueWaitMs, execution_ms: executionMs,
      heartbeat_count: hbCount, retry_count: attempts,
    });
    return { outcome: "succeeded", result, executionMs, heartbeatCount: hbCount };
  } catch (err) {
    const executionMs = Date.now() - startedAt;
    if (err instanceof CancelledError) {
      await recordMetric(supabaseAdmin, {
        worker_name: workerName, job_id: jobId, outcome: "cancelled",
        queue_wait_ms: queueWaitMs, execution_ms: executionMs,
        heartbeat_count: hbCount, retry_count: attempts,
      });
      return { outcome: "cancelled", executionMs, heartbeatCount: hbCount };
    }
    const category = err instanceof WorkerError ? err.category : classifyFailure(err);
    const retryable = isRetryable(category) && attempts < maxAttempts;
    const nextRetryDelayMs = retryable ? computeBackoffMs(attempts) : 0;
    const message = String((err as any)?.message ?? err ?? "error");
    await recordMetric(supabaseAdmin, {
      worker_name: workerName, job_id: jobId,
      outcome: retryable ? "retrying" : "failed",
      failure_category: category,
      queue_wait_ms: queueWaitMs, execution_ms: executionMs,
      heartbeat_count: hbCount, retry_count: attempts,
      meta: safeMeta({ message: message.slice(0, 500), ...(err instanceof WorkerError ? err.meta : {}) }),
    });
    return {
      outcome: "failed",
      error: message,
      category,
      retryable,
      nextRetryDelayMs,
      executionMs,
      heartbeatCount: hbCount,
    };
  } finally {
    if (timer) clearInterval(timer);
  }
}

// ---------------------------------------------------------------------------

/** Insert a single row into worker_metrics; swallows errors so metrics
 * never take a real job down. */
export async function recordMetric(
  supabaseAdmin: any,
  row: {
    worker_name: string;
    job_id?: string | null;
    outcome: "succeeded" | "failed" | "cancelled" | "retrying";
    failure_category?: FailureCategory | null;
    queue_wait_ms?: number | null;
    execution_ms?: number | null;
    heartbeat_count?: number | null;
    retry_count?: number | null;
    meta?: Record<string, unknown> | null;
  },
): Promise<void> {
  try {
    await supabaseAdmin.from("worker_metrics").insert({
      worker_name: row.worker_name,
      job_id: row.job_id ?? null,
      outcome: row.outcome,
      failure_category: row.failure_category ?? null,
      queue_wait_ms: row.queue_wait_ms ?? null,
      execution_ms: row.execution_ms ?? null,
      heartbeat_count: row.heartbeat_count ?? null,
      retry_count: row.retry_count ?? null,
      meta: safeMeta(row.meta ?? undefined),
    });
  } catch {
    // best-effort only
  }
}

/** Run a non-queue background operation (e.g. cron reindex) with metrics +
 * failure classification, without touching content_ingestion_jobs. */
export async function runStandalone<T>(
  supabaseAdmin: any,
  workerName: string,
  op: () => Promise<T>,
): Promise<{ ok: true; result: T; execution_ms: number } | { ok: false; error: string; category: FailureCategory; execution_ms: number }> {
  const start = Date.now();
  try {
    const result = await op();
    const execution_ms = Date.now() - start;
    await recordMetric(supabaseAdmin, { worker_name: workerName, outcome: "succeeded", execution_ms });
    return { ok: true, result, execution_ms };
  } catch (err) {
    const execution_ms = Date.now() - start;
    const category = err instanceof WorkerError ? err.category : classifyFailure(err);
    const message = String((err as any)?.message ?? err ?? "error");
    await recordMetric(supabaseAdmin, {
      worker_name: workerName, outcome: "failed", failure_category: category, execution_ms,
      meta: { message: message.slice(0, 500) },
    });
    return { ok: false, error: message, category, execution_ms };
  }
}
