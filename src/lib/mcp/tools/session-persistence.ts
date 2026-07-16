import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, logInvocation, ok, requireAuth, safe, startTimer, supabaseForUser } from "./_shared";

const NAMESPACE = "mcp_saved_session";

export const saveLearningSessionTool = defineTool({
  name: "save_learning_session",
  title: "Save a learning session snapshot",
  description: "Persist a named snapshot of the student's current context (workspace, chapter, notes, planner, flashcards, quizzes, Raman context) to user_kv_store for later restoration.",
  inputSchema: {
    name: z.string().min(1).max(80),
    snapshot: z.record(z.string(), z.any()).default({}),
  },
  annotations: { readOnlyHint: false, idempotentHint: true },
  handler: async ({ name, snapshot }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    await logInvocation(ctx, "save_learning_session", { name });
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase.from("user_kv_store").upsert({
      user_id: ctx.getUserId(),
      namespace: NAMESPACE,
      key: name,
      value: { ...snapshot, saved_at: new Date().toISOString() },
    }, { onConflict: "user_id,namespace,key" }).select().maybeSingle();
    if (error) return fail("SESSION_SAVE_FAILED", error.message, { retryable: true });
    return ok({ saved: true, name, entry: data }, undefined, { tool: "save_learning_session", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const restoreLearningSessionTool = defineTool({
  name: "restore_learning_session",
  title: "Restore a saved learning session",
  description: "Return the named saved session snapshot for the caller.",
  inputSchema: { name: z.string().min(1) },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ name }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const res = await safe(supabase.from("user_kv_store").select("*").eq("namespace", NAMESPACE).eq("key", name).maybeSingle(), { data: null as any });
    if (!res.data) return fail("SESSION_NOT_FOUND", `No saved session named "${name}"`, { retryable: false });
    return ok({ name, snapshot: res.data.value }, undefined, { tool: "restore_learning_session", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const listSavedSessionsTool = defineTool({
  name: "list_saved_sessions",
  title: "List saved learning sessions",
  description: "List the caller's saved learning session snapshots.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async (_i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const res = await safe(supabase.from("user_kv_store").select("key,value,updated_at").eq("namespace", NAMESPACE).order("updated_at", { ascending: false }).limit(50), { data: [] as any[] });
    return ok({ sessions: (res.data ?? []).map((r: any) => ({ name: r.key, saved_at: r.value?.saved_at ?? r.updated_at })) }, undefined, {
      tool: "list_saved_sessions", toolVersion: "1.0.0", executionTimeMs: stop(),
    });
  },
});
