import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { ToolContext } from "@lovable.dev/mcp-js";

export function supabaseForUser(ctx: ToolContext): SupabaseClient {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: `Bearer ${ctx.getToken()}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function requireAuth(ctx: ToolContext) {
  if (!ctx.isAuthenticated()) {
    return { content: [{ type: "text" as const, text: "Not authenticated" }], isError: true };
  }
  return null;
}

export function ok(structured: Record<string, unknown>, text?: string) {
  return {
    content: [{ type: "text" as const, text: text ?? JSON.stringify(structured, null, 2) }],
    structuredContent: structured,
  };
}

export function fail(message: string) {
  return { content: [{ type: "text" as const, text: message }], isError: true };
}

/** Await a Supabase query builder or promise, returning `fallback` on any error. */
export async function safe<F>(p: PromiseLike<any>, fallback: F): Promise<{ data: any } & F> {
  try {
    const res: any = await p;
    return { ...(fallback as any), ...(res ?? {}) };
  } catch {
    return fallback as any;
  }
}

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
    // never let logging break a tool call
  }
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}
