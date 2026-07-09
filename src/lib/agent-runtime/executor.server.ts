// Agent Runtime executor — server-only. Leases queued jobs, executes one step
// per tick, persists state and events, retries with backoff, and marks the
// job complete when all steps are done.

import { getWorkflow, type StepContext } from "@/lib/agent-runtime/workflows";
import { orchestrateRaman } from "@/lib/raman-intelligence-orchestrator.functions";

type Json = Record<string, unknown>;
const LEASE_SECONDS = 120;

export async function tickAgentRuntime(options?: { limit?: number; owner?: string }) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const owner = options?.owner ?? `worker-${Math.random().toString(36).slice(2, 8)}`;
  const limit = Math.max(1, Math.min(5, options?.limit ?? 3));

  const { data: leased, error } = await supabaseAdmin.rpc("lease_agent_jobs", {
    _owner: owner,
    _limit: limit,
    _lease_seconds: LEASE_SECONDS,
  });
  if (error) throw error;

  const results: Array<{ id: string; status: string; step?: string; error?: string }> = [];
  for (const job of leased ?? []) {
    try {
      const r = await executeOneStep(job as never);
      results.push(r);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      results.push({ id: (job as { id: string }).id, status: "failed", error: message });
    }
  }
  return { owner, leased: leased?.length ?? 0, results };
}

async function executeOneStep(job: {
  id: string;
  user_id: string;
  workflow: string;
  status: string;
  current_step_index: number;
  input: Json;
  state: Json;
  retry_count: number;
  max_retries: number;
  metrics: Json;
  started_at: string | null;
}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const wf = getWorkflow(job.workflow);
  if (!wf) {
    await supabaseAdmin.from("agent_jobs").update(({
      status: "failed",
      error: { message: `Unknown workflow: ${job.workflow}` },
      completed_at: new Date().toISOString(),
    }) as never).eq("id", job.id);
    return { id: job.id, status: "failed", error: "unknown_workflow" };
  }

  // Detect paused/cancelled between ticks (client may have updated the row).
  const { data: fresh } = await supabaseAdmin
    .from("agent_jobs").select("status").eq("id", job.id).maybeSingle();
  if (fresh && fresh.status === "paused") {
    return { id: job.id, status: "paused" };
  }
  if (fresh && fresh.status === "cancelled") {
    return { id: job.id, status: "cancelled" };
  }

  const stepIndex = job.current_step_index;
  const step = wf.steps[stepIndex];
  if (!step) {
    await supabaseAdmin.from("agent_jobs").update(({
      status: "completed",
      progress: 100,
      completed_at: new Date().toISOString(),
      duration_ms: job.started_at
        ? Date.now() - new Date(job.started_at).getTime()
        : null,
    }) as never).eq("id", job.id);
    await logEvent(job.id, job.user_id, "completed", null, "Workflow completed");
    return { id: job.id, status: "completed" };
  }

  await supabaseAdmin.from("agent_jobs").update(({
    current_step: step.title,
    total_steps: wf.steps.length,
  }) as never).eq("id", job.id);
  await logEvent(job.id, job.user_id, "step_start", step.id, step.title);

  const stepStart = Date.now();
  const ctx: StepContext = {
    jobId: job.id,
    userId: job.user_id,
    input: (job.input ?? {}) as Json,
    state: (job.state ?? {}) as Json,
    orchestrate: (req) =>
      orchestrateRaman(req, { supabase: supabaseAdmin, userId: job.user_id }),
    log: (message, payload) => logEvent(job.id, job.user_id, "step_log", step.id, message, payload),
  };

  try {
    const result = (await step.run(ctx)) ?? {};
    const stepDuration = Date.now() - stepStart;
    const nextIndex = stepIndex + 1;
    const done = nextIndex >= wf.steps.length;
    const progress = Math.round((nextIndex / wf.steps.length) * 100);
    const mergedState = { ...(job.state ?? {}), ...(result.statePatch ?? {}) };
    const metrics = {
      ...(job.metrics ?? {}),
      [step.id]: { duration_ms: stepDuration },
    };

    if (result.awaitUser) {
      await supabaseAdmin.from("agent_jobs").update(({
        status: "awaiting_user",
        state: mergedState,
        metrics,
        lease_owner: null,
        lease_expires_at: null,
      }) as never).eq("id", job.id);
      await logEvent(job.id, job.user_id, "awaiting_user", step.id, result.awaitUser.reason);
      return { id: job.id, status: "awaiting_user", step: step.id };
    }

    await supabaseAdmin.from("agent_jobs").update(({
      current_step_index: nextIndex,
      progress,
      state: mergedState,
      metrics,
      retry_count: 0,
      status: done ? "completed" : "running",
      output: done ? { ...(result.output ?? {}), state: mergedState } : null,
      output_link: done ? (result.outputLink ?? null) : null,
      completed_at: done ? new Date().toISOString() : null,
      duration_ms: done && job.started_at
        ? Date.now() - new Date(job.started_at).getTime()
        : null,
      // Release lease so the next tick can pick it up quickly.
      lease_owner: null,
      lease_expires_at: null,
      scheduled_for: new Date().toISOString(),
    }) as never).eq("id", job.id);

    await logEvent(job.id, job.user_id, "step_complete", step.id,
      `Completed in ${stepDuration}ms`, { duration_ms: stepDuration });

    return { id: job.id, status: done ? "completed" : "running", step: step.id };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const nextRetry = job.retry_count + 1;
    const shouldRetry = nextRetry <= job.max_retries;
    const backoffMs = Math.min(60_000, 2 ** nextRetry * 1000);

    await supabaseAdmin.from("agent_jobs").update(({
      status: shouldRetry ? "queued" : "failed",
      retry_count: nextRetry,
      error: { step: step.id, message },
      lease_owner: null,
      lease_expires_at: null,
      scheduled_for: shouldRetry
        ? new Date(Date.now() + backoffMs).toISOString()
        : new Date().toISOString(),
      completed_at: shouldRetry ? null : new Date().toISOString(),
    }) as never).eq("id", job.id);

    await logEvent(job.id, job.user_id,
      shouldRetry ? "step_retry" : "failed",
      step.id, message, { retry: nextRetry, backoff_ms: backoffMs });

    return { id: job.id, status: shouldRetry ? "queued" : "failed", step: step.id, error: message };
  }
}

async function logEvent(
  jobId: string,
  userId: string,
  kind: string,
  step: string | null,
  message: string,
  payload?: Json,
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("agent_job_events").insert({
    job_id: jobId,
    user_id: userId,
    kind,
    step,
    message,
    payload: (payload ?? null) as never,
  });
}
