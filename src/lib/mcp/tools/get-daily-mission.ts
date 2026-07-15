import { defineTool } from "@lovable.dev/mcp-js";
import { fail, logInvocation, ok, requireAuth, supabaseForUser, todayISO } from "./_shared";

export default defineTool({
  name: "get_daily_mission",
  title: "Get today's daily mission",
  description:
    "Return the signed-in student's personalized daily mission: objectives, pending tasks, recommended chapters, revisions due today, current streak, completion percentage, and a short motivational summary.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    const guard = requireAuth(ctx);
    if (guard) return guard;
    await logInvocation(ctx, "get_daily_mission", {});
    const supabase = supabaseForUser(ctx);
    const today = todayISO();

    const [{ data: missions }, { data: streak }, { data: revisions }, { data: plan }] =
      await Promise.all([
        supabase
          .from("daily_missions")
          .select("*")
          .eq("mission_date", today)
          .limit(1)
          .maybeSingle()
          .then((r) => ({ data: r.data }))
          .catch(() => ({ data: null })),
        supabase
          .from("user_streaks")
          .select("*")
          .maybeSingle()
          .then((r) => ({ data: r.data }))
          .catch(() => ({ data: null })),
        supabase
          .from("smart_flashcard_reviews")
          .select("id, due_at, card_id")
          .lte("due_at", `${today}T23:59:59Z`)
          .order("due_at", { ascending: true })
          .limit(25)
          .then((r) => ({ data: r.data ?? [] }))
          .catch(() => ({ data: [] })),
        supabase
          .from("study_plan_items")
          .select("*")
          .eq("scheduled_date", today)
          .order("order_index", { ascending: true })
          .then((r) => ({ data: r.data ?? [] }))
          .catch(() => ({ data: [] })),
      ]);

    const objectives = (plan ?? []).map((p: any) => ({
      id: p.id,
      title: p.title ?? p.item_title ?? "Study block",
      chapter: p.chapter_id ?? null,
      completed: !!p.completed_at,
    }));
    const completed = objectives.filter((o) => o.completed).length;
    const completion_pct = objectives.length ? Math.round((completed / objectives.length) * 100) : 0;
    const estimated_minutes = (plan ?? []).reduce(
      (acc: number, p: any) => acc + (p.estimated_minutes ?? 20),
      0,
    );

    return ok({
      date: today,
      mission: missions ?? null,
      objectives,
      pending_tasks: objectives.filter((o) => !o.completed),
      recommended_chapters: (plan ?? [])
        .map((p: any) => p.chapter_id)
        .filter((v: unknown, i: number, a: unknown[]) => v && a.indexOf(v) === i),
      revisions_due_today: revisions,
      current_streak: streak?.current_streak ?? 0,
      longest_streak: streak?.longest_streak ?? 0,
      estimated_minutes,
      completion_pct,
      raman_summary:
        missions?.motivational_message ??
        (objectives.length === 0
          ? "No mission yet for today. Open Anusandhan to generate one."
          : `You've completed ${completion_pct}% of today's plan. Keep the streak going!`),
    });
  },
});
