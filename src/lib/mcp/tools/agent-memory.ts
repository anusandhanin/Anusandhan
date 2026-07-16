import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, logInvocation, ok, requireAuth, safe, startTimer, supabaseForUser } from "./_shared";

export const getAgentMemoryTool = defineTool({
  name: "get_agent_memory",
  title: "Get agent memory",
  description: "Return persistent Raman/learning memory for the signed-in student: goals, preferences, recent conversations, current subject, active mock, active revision.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async (_i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    await logInvocation(ctx, "get_agent_memory", {});
    const supabase = supabaseForUser(ctx);
    const [ramanMem, kv, session] = await Promise.all([
      safe(supabase.from("raman_user_memory").select("*").maybeSingle(), { data: null as any }),
      safe(supabase.from("user_kv_store").select("key,value").eq("namespace","agent_memory"), { data: [] as any[] }),
      safe(supabase.from("learning_sessions").select("subject,chapter,workspace,updated_at").order("updated_at",{ascending:false}).limit(1).maybeSingle(), { data: null as any }),
    ]);
    const kvMap: Record<string, unknown> = {};
    for (const row of (kv.data ?? [])) kvMap[row.key] = row.value;
    return ok({
      raman_memory: ramanMem.data,
      preferences: kvMap.preferences ?? null,
      goals: kvMap.goals ?? null,
      current_subject: session.data?.subject ?? null,
      active_mock: kvMap.active_mock ?? null,
      active_revision: kvMap.active_revision ?? null,
      last_conversations: kvMap.last_conversations ?? [],
    }, undefined, { tool: "get_agent_memory", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const updateAgentMemoryTool = defineTool({
  name: "update_agent_memory",
  title: "Update agent memory",
  description: "Merge keys into the student's persistent agent memory (goals, preferences, active_mock, active_revision, last_conversations). Namespaced to `agent_memory` in user_kv_store.",
  inputSchema: {
    updates: z.record(z.string(), z.any()).describe("Object of key → value pairs to merge into agent memory."),
  },
  annotations: { readOnlyHint: false, idempotentHint: false },
  handler: async ({ updates }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const rows = Object.entries(updates).map(([key, value]) => ({
      user_id: ctx.getUserId(),
      namespace: "agent_memory",
      key,
      value,
    }));
    const { error } = await supabase.from("user_kv_store").upsert(rows, { onConflict: "user_id,namespace,key" });
    if (error) return fail("MEMORY_UPDATE_FAILED", error.message, { retryable: true });
    return ok({ updated_keys: Object.keys(updates) }, undefined, { tool: "update_agent_memory", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});
