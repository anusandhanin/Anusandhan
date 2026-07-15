import { createClient } from "@supabase/supabase-js";
import { defineTool, type ToolContext } from "@lovable.dev/mcp-js";
import { z } from "zod";

function supabaseForUser(ctx: ToolContext) {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: `Bearer ${ctx.getToken()}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export default defineTool({
  name: "list_recent_learning_events",
  title: "List recent learning events",
  description:
    "List the signed-in student's most recent learning events (sessions, quizzes, reading, revision) with timestamps and surface. Read-only.",
  inputSchema: {
    limit: z.number().int().min(1).max(50).default(10).describe("How many events to return (1-50)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ limit }, ctx) => {
    if (!ctx.isAuthenticated()) {
      return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    }
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("learning_events")
      .select("id, event_type, surface, payload, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) {
      return { content: [{ type: "text", text: error.message }], isError: true };
    }
    const rows = data ?? [];
    const summary = rows.length === 0
      ? "No recent learning events for this student."
      : rows
          .map((r) => `• ${r.created_at} — ${r.event_type}${r.surface ? ` (${r.surface})` : ""}`)
          .join("\n");
    return {
      content: [{ type: "text", text: summary }],
      structuredContent: { events: rows },
    };
  },
});
