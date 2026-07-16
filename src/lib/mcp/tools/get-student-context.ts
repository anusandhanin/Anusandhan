import { defineTool } from "@lovable.dev/mcp-js";
import { cacheGet, cacheKey, cacheSet, logInvocation, ok, requireAuth, safe, startTimer, supabaseForUser, todayISO } from "./_shared";

export default defineTool({
  name: "get_student_context",
  title: "Get canonical student context",
  description:
    "Return the signed-in student's full context: current exam, subjects, active classroom/chapter, today's mission, streak, weak concepts, revision due, current study plan, last session, mastery summary, and readiness score. Canonical context provider for AI agents.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const userId = ctx.getUserId() ?? "anon";
    const key = cacheKey(userId, "get_student_context");
    const cached = cacheGet<Record<string, unknown>>(key);
    if (cached) return ok(cached, undefined, { tool: "get_student_context", toolVersion: "1.0.0", executionTimeMs: stop(), cacheHit: true });

    await logInvocation(ctx, "get_student_context", {});
    const supabase = supabaseForUser(ctx);
    const today = todayISO();

    const [exam, profile, session, mission, streak, stats, weak, revision, plan, mastery] = await Promise.all([
      safe(supabase.from("user_exam_selection").select("*").order("updated_at",{ascending:false}).limit(1).maybeSingle(), { data: null as any }),
      safe(supabase.from("student_profile").select("*").maybeSingle(), { data: null as any }),
      safe(supabase.from("learning_sessions").select("*").order("updated_at",{ascending:false}).limit(1).maybeSingle(), { data: null as any }),
      safe(supabase.from("daily_missions").select("*").eq("mission_date", today).maybeSingle(), { data: null as any }),
      safe(supabase.from("user_streaks").select("*").maybeSingle(), { data: null as any }),
      safe(supabase.from("learner_stats").select("*").maybeSingle(), { data: null as any }),
      safe(supabase.from("user_concept_mastery").select("concept_id,subject,mastery_score").order("mastery_score",{ascending:true}).limit(5), { data: [] as any[] }),
      safe(supabase.from("smart_flashcard_reviews").select("id,due_at").lte("due_at",`${today}T23:59:59Z`).limit(50), { data: [] as any[] }),
      safe(supabase.from("study_plans").select("*").order("updated_at",{ascending:false}).limit(1).maybeSingle(), { data: null as any }),
      safe(supabase.from("user_concept_mastery").select("mastery_score"), { data: [] as any[] }),
    ]);

    const scores = (mastery.data ?? []).map((m: any) => Number(m.mastery_score ?? 0));
    const avgMastery = scores.length ? scores.reduce((a: number, b: number) => a + b, 0) / scores.length : 0;
    const readiness = Math.round((avgMastery * 0.6 + Math.min(1,(streak.data?.current_streak ?? 0)/30)*0.4) * 100);

    const payload = {
      current_exam: exam.data,
      enrolled_subjects: profile.data?.subjects ?? null,
      active_classroom: session.data?.workspace ?? null,
      current_chapter: session.data?.chapter ?? null,
      today_mission: mission.data,
      learning_streak: streak.data ?? { current_streak: 0, longest_streak: 0 },
      weak_concepts: weak.data ?? [],
      revision_due_count: (revision.data ?? []).length,
      current_study_plan: plan.data,
      last_session: session.data,
      mastery_summary: { average: Number(avgMastery.toFixed(3)), concepts_tracked: scores.length },
      readiness_score: readiness,
      stats: stats.data,
    };
    cacheSet(key, payload, 60);
    return ok(payload, undefined, { tool: "get_student_context", toolVersion: "1.0.0", executionTimeMs: stop(), cacheHit: false });
  },
});
