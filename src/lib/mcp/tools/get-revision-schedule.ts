import { defineTool } from "@lovable.dev/mcp-js";
import { logInvocation, ok, requireAuth, safe, supabaseForUser, todayISO } from "./_shared";

export default defineTool({
  name: "get_revision_schedule",
  title: "Get revision schedule",
  description:
    "Return the student's spaced-repetition revision schedule: due today, overdue, upcoming queue, next review dates, and estimated completion time.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    const guard = requireAuth(ctx);
    if (guard) return guard;
    await logInvocation(ctx, "get_revision_schedule", {});
    const supabase = supabaseForUser(ctx);
    const today = todayISO();
    const endOfToday = `${today}T23:59:59Z`;

    const dueTodayRes = await safe(
      supabase
        .from("smart_flashcard_reviews")
        .select("id, card_id, due_at, interval_days")
        .gte("due_at", `${today}T00:00:00Z`)
        .lte("due_at", endOfToday)
        .order("due_at", { ascending: true }),
      { data: [] as any[] },
    );
    const overdueRes = await safe(
      supabase
        .from("smart_flashcard_reviews")
        .select("id, card_id, due_at, interval_days")
        .lt("due_at", `${today}T00:00:00Z`)
        .order("due_at", { ascending: true })
        .limit(100),
      { data: [] as any[] },
    );
    const upcomingRes = await safe(
      supabase
        .from("smart_flashcard_reviews")
        .select("id, card_id, due_at, interval_days")
        .gt("due_at", endOfToday)
        .order("due_at", { ascending: true })
        .limit(50),
      { data: [] as any[] },
    );

    const dueToday = dueTodayRes.data ?? [];
    const overdue = overdueRes.data ?? [];
    const upcoming = upcomingRes.data ?? [];
    const totalNow = dueToday.length + overdue.length;

    return ok({
      date: today,
      due_today: dueToday,
      overdue,
      upcoming_queue: upcoming,
      next_review_dates: upcoming.slice(0, 10).map((u: any) => u.due_at),
      estimated_completion_minutes: Math.round(totalNow * 0.5),
    });
  },
});
