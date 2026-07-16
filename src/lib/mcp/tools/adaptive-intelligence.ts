import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { logInvocation, ok, requireAuth, safe, startTimer, supabaseForUser } from "./_shared";

async function loadSignals(ctx: any) {
  const supabase = supabaseForUser(ctx);
  const [mastery, quizzes, streak, revision] = await Promise.all([
    safe(supabase.from("user_concept_mastery").select("mastery_score"), { data: [] as any[] }),
    safe(supabase.from("ai_quiz_attempts").select("score,total_questions").not("completed_at", "is", null).order("completed_at", { ascending: false }).limit(20), { data: [] as any[] }),
    safe(supabase.from("user_streaks").select("current_streak,longest_streak").maybeSingle(), { data: null as any }),
    safe(supabase.from("smart_flashcard_reviews").select("id,due_at"), { data: [] as any[] }),
  ]);
  const scores = (mastery.data ?? []).map((m: any) => Number(m.mastery_score ?? 0));
  const avgMastery = scores.length ? scores.reduce((a: number, b: number) => a + b, 0) / scores.length : 0.3;
  const accuracies = (quizzes.data ?? []).map((q: any) => (q.score ?? 0) / Math.max(1, q.total_questions ?? 1));
  const accuracy = accuracies.length ? accuracies.reduce((a: number, b: number) => a + b, 0) / accuracies.length : 0.5;
  const now = Date.now();
  const overdue = (revision.data ?? []).filter((r: any) => new Date(r.due_at).getTime() < now).length;
  return {
    avgMastery, accuracy,
    conceptsTracked: scores.length,
    quizAttempts: accuracies.length,
    currentStreak: streak.data?.current_streak ?? 0,
    longestStreak: streak.data?.longest_streak ?? 0,
    overdueRevisions: overdue,
  };
}

export const predictLearningOutcomeTool = defineTool({
  name: "predict_learning_outcome",
  title: "Predict learning outcome",
  description: "Predict the probability of a positive outcome (passing / hitting target score) on the student's exam given current signals.",
  inputSchema: { target_score: z.number().min(0).max(100).default(60) },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ target_score }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    await logInvocation(ctx, "predict_learning_outcome", { target_score });
    const s = await loadSignals(ctx);
    const proxy = s.avgMastery * 0.6 + s.accuracy * 0.4;
    const projected = Math.round(proxy * 100);
    const probability = Math.min(1, Math.max(0, 1 - Math.abs(target_score / 100 - proxy) - 0.1));
    return ok({
      target_score,
      projected_score: projected,
      probability: Number(probability.toFixed(3)),
      confidence: s.conceptsTracked > 20 && s.quizAttempts > 5 ? 0.75 : 0.4,
      signals: s,
      recommendations: probability < 0.5 ? ["increase_daily_study","focus_weak_topics","attempt_mock_test"] : ["maintain_streak","targeted_revision"],
    }, undefined, { tool: "predict_learning_outcome", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const estimateReadinessTool = defineTool({
  name: "estimate_readiness",
  title: "Estimate exam readiness",
  description: "Estimate the student's exam readiness score (0–100) with breakdown.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async (_i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const s = await loadSignals(ctx);
    const readiness = Math.round((s.avgMastery * 0.5 + s.accuracy * 0.3 + Math.min(1, s.currentStreak / 30) * 0.2) * 100);
    return ok({
      readiness_score: readiness,
      breakdown: {
        mastery_component: Math.round(s.avgMastery * 50),
        accuracy_component: Math.round(s.accuracy * 30),
        consistency_component: Math.round(Math.min(1, s.currentStreak / 30) * 20),
      },
      signals: s,
    }, undefined, { tool: "estimate_readiness", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const estimateCompletionTimeTool = defineTool({
  name: "estimate_completion_time",
  title: "Estimate completion time",
  description: "Estimate hours needed to complete a target (syllabus, chapter, revision queue) given the student's velocity.",
  inputSchema: {
    scope: z.enum(["syllabus","chapter","revision_queue"]).default("syllabus"),
    chapter_id: z.string().optional(),
  },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ scope, chapter_id }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    let conceptsRemaining = 0;
    if (scope === "revision_queue") {
      const r = await safe(supabase.from("smart_flashcard_reviews").select("id"), { data: [] as any[] });
      conceptsRemaining = (r.data ?? []).length;
    } else {
      let q = supabase.from("concepts").select("id,est_minutes");
      if (scope === "chapter" && chapter_id) q = q.eq("chapter", chapter_id);
      const c = await safe(q, { data: [] as any[] });
      conceptsRemaining = (c.data ?? []).length;
    }
    const estMinutes = conceptsRemaining * (scope === "revision_queue" ? 1 : 20);
    return ok({
      scope, chapter_id: chapter_id ?? null,
      items_remaining: conceptsRemaining,
      estimated_minutes: estMinutes,
      estimated_hours: Number((estMinutes / 60).toFixed(1)),
    }, undefined, { tool: "estimate_completion_time", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const detectLearningRiskTool = defineTool({
  name: "detect_learning_risk",
  title: "Detect learning risk",
  description: "Detect risk factors (broken streak, mounting overdue revisions, plateauing accuracy) and suggest interventions.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async (_i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const s = await loadSignals(ctx);
    const risks: any[] = [];
    if (s.overdueRevisions > 20) risks.push({ risk: "overdue_revisions", severity: "high", value: s.overdueRevisions, intervention: "Run `execute_learning_workflow` with `revision_session`." });
    if (s.currentStreak === 0 && s.longestStreak > 3) risks.push({ risk: "broken_streak", severity: "medium", intervention: "Do today's daily mission to restart the streak." });
    if (s.accuracy < 0.4 && s.quizAttempts >= 5) risks.push({ risk: "low_accuracy", severity: "high", value: s.accuracy, intervention: "Focus on weak topics before generating new content." });
    if (s.avgMastery < 0.3 && s.conceptsTracked > 10) risks.push({ risk: "low_mastery", severity: "medium", value: s.avgMastery, intervention: "Follow `recommend_learning_path`." });
    return ok({
      risks,
      overall_risk: risks.some((r) => r.severity === "high") ? "high" : risks.length ? "medium" : "low",
      signals: s,
    }, undefined, { tool: "detect_learning_risk", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});
