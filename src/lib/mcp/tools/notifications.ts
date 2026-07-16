import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, logInvocation, ok, requireAuth, safe, startTimer, supabaseForUser } from "./_shared";

export const listNotificationsTool = defineTool({
  name: "list_notifications",
  title: "List notifications",
  description: "List the student's active notifications (mock ready, quiz completed, revision due, study reminder, Raman finished, upload processed). Reuses exam_notifications.",
  inputSchema: {
    limit: z.number().int().min(1).max(100).default(25),
    category: z.string().optional(),
  },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async (i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    await logInvocation(ctx, "list_notifications", i);
    const supabase = supabaseForUser(ctx);
    let q = supabase.from("exam_notifications").select("id,category,title,summary,event_date,status,published_at").order("published_at",{ascending:false}).limit(i.limit);
    if (i.category) q = q.eq("category", i.category);
    const res = await safe(q, { data: [] as any[] });
    return ok({ notifications: res.data ?? [] }, undefined, { tool: "list_notifications", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const dismissNotificationTool = defineTool({
  name: "dismiss_notification",
  title: "Dismiss a notification",
  description: "Mark a notification as dismissed for the signed-in student (logged as a learning_event; underlying notification remains readable by other users).",
  inputSchema: { notification_id: z.string().uuid() },
  annotations: { readOnlyHint: false, idempotentHint: true },
  handler: async ({ notification_id }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const { error } = await supabase.from("learning_events").insert({
      user_id: ctx.getUserId(),
      event_type: "notification_dismissed",
      surface: "mcp",
      payload: { notification_id },
    });
    if (error) return fail("DISMISS_FAILED", error.message, { retryable: true });
    return ok({ dismissed: true, notification_id }, undefined, { tool: "dismiss_notification", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});
