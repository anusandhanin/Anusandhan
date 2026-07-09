// Slice 9 — Agent Runtime server functions.
// Users invoke these to create, control, and observe long-running jobs.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { listWorkflows, getWorkflow } from "@/lib/agent-runtime/workflows";

// ── List workflows (static) ────────────────────────────────────────────
export const listAgentWorkflows = createServerFn({ method: "GET" })
  .handler(async () => listWorkflows());

// ── Create a job ───────────────────────────────────────────────────────
const CreateSchema = z.object({
  workflow: z.string().min(1),
  title: z.string().min(1).optional(),
  input: z.record(z.string(), z.unknown()).optional(),
  priority: z.number().int().optional(),
});

export const createAgentJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => CreateSchema.parse(v))
  .handler(async ({ data, context }) => {
    const wf = getWorkflow(data.workflow);
    if (!wf) throw new Error(`Unknown workflow: ${data.workflow}`);
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("agent_jobs")
      .insert(({
        user_id: userId,
        workflow: wf.id,
        title: data.title ?? wf.title,
        input: (data.input ?? {}) as never,
        total_steps: wf.steps.length,
        priority: data.priority ?? 0,
      }) as never)
      .select("id, status")
      .single();
    if (error) throw error;

    // Kick the worker so the job starts within seconds instead of waiting for cron.
    void fireAndForgetTick();
    return row;
  });

// ── List user's jobs ───────────────────────────────────────────────────
const ListSchema = z.object({
  status: z.array(z.string()).optional(),
  limit: z.number().int().min(1).max(100).optional(),
}).optional();

export const listAgentJobs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => ListSchema.parse(v) ?? {})
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    let q = supabase
      .from("agent_jobs")
      .select("id, workflow, title, status, current_step, current_step_index, total_steps, progress, output_link, error, started_at, completed_at, eta, created_at, updated_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(data?.limit ?? 25);
    if (data?.status?.length) q = q.in("status", data.status);
    const { data: rows, error } = await q;
    if (error) throw error;
    return rows ?? [];
  });

// ── Job control ────────────────────────────────────────────────────────
const IdSchema = z.object({ id: z.string().uuid() });

const controlUpdate = (
  status: "paused" | "queued" | "cancelled",
  extra: Record<string, unknown> = {},
) =>
  createServerFn({ method: "POST" })
    .middleware([requireSupabaseAuth])
    .inputValidator((v: unknown) => IdSchema.parse(v))
    .handler(async ({ data, context }) => {
      const { supabase, userId } = context;
      const { error } = await supabase
        .from("agent_jobs")
        .update(({ status, ...extra }) as never)
        .eq("id", data.id)
        .eq("user_id", userId);
      if (error) throw error;
      if (status === "queued") void fireAndForgetTick();
      return { ok: true };
    });

export const pauseAgentJob = controlUpdate("paused");
export const resumeAgentJob = controlUpdate("queued", { scheduled_for: new Date().toISOString() });
export const cancelAgentJob = controlUpdate("cancelled", { completed_at: new Date().toISOString() });

export const retryAgentJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => IdSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("agent_jobs")
      .update(({
        status: "queued",
        retry_count: 0,
        error: null,
        scheduled_for: new Date().toISOString(),
      }) as never)
      .eq("id", data.id)
      .eq("user_id", userId);
    if (error) throw error;
    void fireAndForgetTick();
    return { ok: true };
  });

// ── Job events (audit trail) ───────────────────────────────────────────
export const listAgentJobEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => IdSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: rows, error } = await supabase
      .from("agent_job_events")
      .select("id, kind, step, message, payload, created_at")
      .eq("job_id", data.id)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    return rows ?? [];
  });

// ── Best-effort worker kick (server-only fetch to the public hook) ─────
async function fireAndForgetTick() {
  try {
    const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;
    const base = process.env.PUBLIC_APP_URL ?? process.env.APP_URL ?? "";
    if (!key || !base) return;
    await fetch(`${base}/api/public/hooks/agent-runtime-tick`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: key },
      body: "{}",
    });
  } catch {
    /* best-effort */
  }
}
