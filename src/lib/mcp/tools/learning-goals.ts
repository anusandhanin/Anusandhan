import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, logInvocation, ok, requireAuth, safe, startTimer, supabaseForUser } from "./_shared";

const GOAL_TYPES = [
  "finish_syllabus","complete_chapter","solve_pyqs","improve_mastery","increase_streak","reach_target_score","custom",
] as const;

export const createLearningGoalTool = defineTool({
  name: "create_learning_goal",
  title: "Create a learning goal",
  description: "Create a learning goal for the signed-in student. Reuses the nova_goals table.",
  inputSchema: {
    goal_type: z.enum(GOAL_TYPES),
    title: z.string().min(2),
    target: z.record(z.string(), z.any()).default({}).describe("Structured target (e.g. { chapter_id, target_score })."),
    due_date: z.string().optional().describe("ISO date."),
  },
  annotations: { readOnlyHint: false, idempotentHint: false },
  handler: async (i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    await logInvocation(ctx, "create_learning_goal", { goal_type: i.goal_type });
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase.from("nova_goals").insert({
      user_id: ctx.getUserId(),
      goal_type: i.goal_type,
      title: i.title,
      target: i.target,
      status: "active",
      progress: 0,
      due_date: i.due_date ?? null,
    }).select().maybeSingle();
    if (error) return fail("GOAL_CREATE_FAILED", error.message, { retryable: true });
    return ok({ goal: data }, undefined, { tool: "create_learning_goal", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const updateLearningGoalTool = defineTool({
  name: "update_learning_goal",
  title: "Update a learning goal",
  description: "Update fields on a learning goal owned by the caller (title, target, progress, milestones, due_date, status).",
  inputSchema: {
    goal_id: z.string().uuid(),
    updates: z.record(z.string(), z.any()),
  },
  annotations: { readOnlyHint: false, idempotentHint: true },
  handler: async ({ goal_id, updates }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase.from("nova_goals").update(updates).eq("id", goal_id).select().maybeSingle();
    if (error) return fail("GOAL_UPDATE_FAILED", error.message, { retryable: true });
    if (!data) return fail("GOAL_NOT_FOUND", "Goal not found", { retryable: false });
    return ok({ goal: data }, undefined, { tool: "update_learning_goal", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const completeLearningGoalTool = defineTool({
  name: "complete_learning_goal",
  title: "Complete a learning goal",
  description: "Mark a learning goal as completed.",
  inputSchema: { goal_id: z.string().uuid() },
  annotations: { readOnlyHint: false, idempotentHint: true },
  handler: async ({ goal_id }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase.from("nova_goals").update({
      status: "completed", progress: 100, completed_at: new Date().toISOString(),
    }).eq("id", goal_id).select().maybeSingle();
    if (error) return fail("GOAL_COMPLETE_FAILED", error.message, { retryable: true });
    if (!data) return fail("GOAL_NOT_FOUND", "Goal not found", { retryable: false });
    return ok({ goal: data }, undefined, { tool: "complete_learning_goal", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const listLearningGoalsTool = defineTool({
  name: "list_learning_goals",
  title: "List learning goals",
  description: "List the caller's learning goals with progress, milestones, and estimated finish.",
  inputSchema: {
    status: z.enum(["active","completed","paused","cancelled"]).optional(),
    limit: z.number().int().min(1).max(100).default(50),
  },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async (i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    let q = supabase.from("nova_goals").select("*").order("updated_at", { ascending: false }).limit(i.limit);
    if (i.status) q = q.eq("status", i.status);
    const res = await safe(q, { data: [] as any[] });
    return ok({ goals: res.data ?? [] }, undefined, { tool: "list_learning_goals", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const deleteLearningGoalTool = defineTool({
  name: "delete_learning_goal",
  title: "Delete a learning goal",
  description: "Delete a learning goal owned by the caller.",
  inputSchema: { goal_id: z.string().uuid() },
  annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
  handler: async ({ goal_id }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const { error } = await supabase.from("nova_goals").delete().eq("id", goal_id);
    if (error) return fail("GOAL_DELETE_FAILED", error.message, { retryable: true });
    return ok({ deleted: true, goal_id }, undefined, { tool: "delete_learning_goal", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});
