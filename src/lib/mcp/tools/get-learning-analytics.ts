import { defineTool } from "@lovable.dev/mcp-js";
import { logInvocation, ok, requireAuth, safe, supabaseForUser } from "./_shared";

export default defineTool({
  name: "get_learning_analytics",
  title: "Get learning analytics",
  description:
    "Return the student's aggregate learning analytics: study time, streak, consistency, mastery trend, quiz accuracy, mock performance, revision consistency, strongest and weakest topics, recommended focus areas, and overall readiness score.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    const guard = requireAuth(ctx);
    if (guard) return guard;
    await logInvocation(ctx, "get_learning_analytics", {});
    const supabase = supabaseForUser(ctx);

    const statsRes = await safe(
      supabase.from("learner_stats").select("*").maybeSingle(),
      { data: null as any },
    );
    const streakRes = await safe(
      supabase.from("user_streaks").select("*").maybeSingle(),
      { data: null as any },
    );
    const strongestRes = await safe(
      supabase
        .from("user_concept_mastery")
        .select("concept_id, subject, mastery_score")
        .order("mastery_score", { ascending: false })
        .limit(5),
      { data: [] as any[] },
    );
    const weakestRes = await safe(
      supabase
        .from("user_concept_mastery")
        .select("concept_id, subject, mastery_score")
        .order("mastery_score", { ascending: true })
        .limit(5),
      { data: [] as any[] },
    );
    const quizRes = await safe(
      supabase
        .from("ai_quiz_attempts")
        .select("score, total_questions, completed_at")
        .not("completed_at", "is", null)
        .order("completed_at", { ascending: false })
        .limit(20),
      { data: [] as any[] },
    );

    const stats = statsRes.data;
    const streak = streakRes.data;
    const quizAttempts = quizRes.data ?? [];
    const attempted = quizAttempts.length;
    const accuracy = attempted
      ? quizAttempts.reduce(
          (a: number, q: any) => a + (q.score ?? 0) / Math.max(1, q.total_questions ?? 1),
          0,
        ) / attempted
      : 0;

    const avgMastery = stats?.average_mastery ?? null;
    const readiness = Math.round(
      ((avgMastery ?? 0.4) * 0.5 + accuracy * 0.3 + Math.min(1, (streak?.current_streak ?? 0) / 30) * 0.2) *
        100,
    );

    return ok({
      study_time_minutes: stats?.total_study_minutes ?? 0,
      current_streak: streak?.current_streak ?? 0,
      longest_streak: streak?.longest_streak ?? 0,
      consistency_score: stats?.consistency_score ?? null,
      mastery_trend: stats?.mastery_trend ?? null,
      quiz_accuracy: Math.round(accuracy * 100),
      recent_quiz_attempts: attempted,
      mock_performance: stats?.mock_performance ?? null,
      revision_consistency: stats?.revision_consistency ?? null,
      strongest_topics: strongestRes.data ?? [],
      weakest_topics: weakestRes.data ?? [],
      recommended_focus_areas: (weakestRes.data ?? []).slice(0, 3).map((w: any) => w.concept_id),
      overall_readiness_score: readiness,
    });
  },
});
