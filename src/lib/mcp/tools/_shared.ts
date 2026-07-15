import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { ToolContext, ToolResult } from "@lovable.dev/mcp-js";

/**
 * RLS-scoped Supabase client that acts as the signed-in student.
 * Never uses the service role — every query runs under the caller's identity.
 */
export function supabaseForUser(ctx: ToolContext): SupabaseClient {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: `Bearer ${ctx.getToken()}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function requireAuth(ctx: ToolContext): ToolResult | null {
  if (!ctx.isAuthenticated()) {
    return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
  }
  return null;
}

export function ok(structured: Record<string, unknown>, text?: string): ToolResult {
  return {
    content: [{ type: "text", text: text ?? JSON.stringify(structured, null, 2) }],
    structuredContent: structured,
  };
}

export function fail(message: string): ToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}

/** Log an MCP tool invocation to learning_events for observability (best-effort). */
export async function logInvocation(
  ctx: ToolContext,
  toolName: string,
  input: Record<string, unknown>,
): Promise<void> {
  try {
    const supabase = supabaseForUser(ctx);
    await supabase.from("learning_events").insert({
      user_id: ctx.getUserId(),
      event_type: "mcp_tool_invoked",
      surface: "mcp",
      payload: { tool: toolName, input, client_id: ctx.getClientId?.() ?? null },
    });
  } catch {
    // Never let logging break a tool call.
  }
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}
