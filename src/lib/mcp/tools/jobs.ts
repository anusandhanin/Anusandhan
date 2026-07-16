import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, logInvocation, ok, requireAuth, safe, startTimer, supabaseForUser } from "./_shared";

const JOB_TYPES = [
  "mock_generation",
  "quiz_generation",
  "raman_document_analysis",
  "flashcard_generation",
  "knowledge_extraction",
  "analytics_computation",
] as const;

export const createJobTool = defineTool({
  name: "create_job",
  title: "Create a long-running agent job",
  description:
    "Queue a long-running Anusandhan job. Reuses the existing agent_jobs infrastructure — the worker picks it up and updates progress. Poll with `get_job_status` or list via `list_jobs`.",
  inputSchema: {
    job_type: z.enum(JOB_TYPES),
    title: z.string().optional(),
    input: z.record(z.string(), z.any()).default({}),
    priority: z.number().int().min(0).max(10).default(5),
  },
  annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false },
  handler: async (i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    await logInvocation(ctx, "create_job", { job_type: i.job_type });
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase.from("agent_jobs").insert({
      user_id: ctx.getUserId(),
      workflow: i.job_type,
      title: i.title ?? i.job_type,
      status: "queued",
      input: i.input,
      priority: i.priority,
      progress: 0,
    }).select().single();
    if (error) return fail("JOB_CREATE_FAILED", error.message, { retryable: true });
    return ok({ job: data }, undefined, { tool: "create_job", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const getJobStatusTool = defineTool({
  name: "get_job_status",
  title: "Get job status",
  description: "Return status, progress, current step, ETA, result, and error for one agent job owned by the caller.",
  inputSchema: { job_id: z.string().uuid() },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ job_id }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase.from("agent_jobs").select("*").eq("id", job_id).maybeSingle();
    if (error) return fail("JOB_LOOKUP_FAILED", error.message, { retryable: true });
    if (!data) return fail("JOB_NOT_FOUND", "Job not found", { retryable: false });
    return ok({
      id: data.id,
      status: data.status,
      progress: Number(data.progress ?? 0),
      currentStep: data.current_step,
      currentStepIndex: data.current_step_index,
      totalSteps: data.total_steps,
      startedAt: data.started_at,
      updatedAt: data.updated_at,
      estimatedCompletion: data.eta,
      result: data.output,
      error: data.error,
    }, undefined, { tool: "get_job_status", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const listJobsTool = defineTool({
  name: "list_jobs",
  title: "List agent jobs",
  description: "List the caller's recent agent jobs, optionally filtered by status or type.",
  inputSchema: {
    status: z.enum(["queued","running","completed","failed","cancelled"]).optional(),
    job_type: z.enum(JOB_TYPES).optional(),
    limit: z.number().int().min(1).max(100).default(25),
  },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async (i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    let q = supabase.from("agent_jobs").select("id,workflow,title,status,progress,current_step,started_at,updated_at,eta").order("updated_at", { ascending: false }).limit(i.limit);
    if (i.status) q = q.eq("status", i.status);
    if (i.job_type) q = q.eq("workflow", i.job_type);
    const res = await safe(q, { data: [] as any[] });
    return ok({ jobs: res.data ?? [] }, undefined, { tool: "list_jobs", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const cancelJobTool = defineTool({
  name: "cancel_job",
  title: "Cancel a job",
  description: "Request cancellation of a queued or running agent job owned by the caller.",
  inputSchema: { job_id: z.string().uuid() },
  annotations: { readOnlyHint: false, idempotentHint: true },
  handler: async ({ job_id }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase.from("agent_jobs")
      .update({ status: "cancelled", completed_at: new Date().toISOString() })
      .eq("id", job_id).in("status", ["queued","running"]).select().maybeSingle();
    if (error) return fail("JOB_CANCEL_FAILED", error.message, { retryable: true });
    if (!data) return fail("JOB_NOT_CANCELLABLE", "Job not found or already terminal", { retryable: false });
    return ok({ job: data }, undefined, { tool: "cancel_job", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});
