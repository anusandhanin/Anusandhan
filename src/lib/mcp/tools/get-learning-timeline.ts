import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { logInvocation, ok, requireAuth, safe, startTimer, supabaseForUser } from "./_shared";

export default defineTool({
  name: "get_learning_timeline",
  title: "Get unified learning timeline",
  description: "Return a unified, paginated timeline of the student's learning activity: study sessions, quizzes, mock tests, uploads, revisions, Raman conversations, streak events, milestones, planner events, achievements.",
  inputSchema: {
    from: z.string().optional().describe("ISO timestamp (inclusive)"),
    to: z.string().optional().describe("ISO timestamp (exclusive)"),
    types: z.array(z.string()).optional().describe("Filter by event_type / surface."),
    limit: z.number().int().min(1).max(200).default(100),
    cursor: z.string().optional().describe("ISO timestamp; return events strictly older than this."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async (i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    await logInvocation(ctx, "get_learning_timeline", { from: i.from, to: i.to });
    const supabase = supabaseForUser(ctx);
    let q = supabase.from("learning_events")
      .select("id,event_type,surface,payload,created_at")
      .order("created_at", { ascending: false })
      .limit(i.limit);
    if (i.from) q = q.gte("created_at", i.from);
    if (i.to) q = q.lt("created_at", i.to);
    if (i.cursor) q = q.lt("created_at", i.cursor);
    if (i.types?.length) q = q.in("event_type", i.types);
    const res = await safe(q, { data: [] as any[] });
    const events = res.data ?? [];
    const nextCursor = events.length === i.limit ? events[events.length - 1]?.created_at ?? null : null;
    return ok({ events, next_cursor: nextCursor, count: events.length }, undefined, {
      tool: "get_learning_timeline", toolVersion: "1.0.0", executionTimeMs: stop(),
    });
  },
});
