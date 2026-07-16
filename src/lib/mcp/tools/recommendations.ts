import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { logInvocation, ok, requireAuth, safe, startTimer, supabaseForUser, todayISO } from "./_shared";

type Reco = {
  action: string;
  target?: unknown;
  reason: string;
  confidence: number;
  estimated_impact: "low" | "medium" | "high";
  estimated_minutes: number;
  priority: number;
};

export const recommendNextActionTool = defineTool({
  name: "recommend_next_action",
  title: "Recommend next action",
  description: "Recommend the single best next action for the student, drawing from adaptive engine signals (revision due, weak concepts, mission progress). Includes reason, confidence, impact, time, priority.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async (_i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    await logInvocation(ctx, "recommend_next_action", {});
    const supabase = supabaseForUser(ctx);
    const today = todayISO();
    const [revision, weak, mission, unfinishedQuiz] = await Promise.all([
      safe(supabase.from("smart_flashcard_reviews").select("id").lte("due_at", `${today}T23:59:59Z`).limit(50), { data: [] as any[] }),
      safe(supabase.from("user_concept_mastery").select("concept_id,subject,mastery_score").order("mastery_score", { ascending: true }).limit(3), { data: [] as any[] }),
      safe(supabase.from("daily_missions").select("*").eq("mission_date", today).maybeSingle(), { data: null as any }),
      safe(supabase.from("ai_quiz_attempts").select("*").is("completed_at", null).order("started_at", { ascending: false }).limit(1).maybeSingle(), { data: null as any }),
    ]);

    const recos: Reco[] = [];
    if (unfinishedQuiz.data) recos.push({
      action: "resume_quiz", target: unfinishedQuiz.data.id,
      reason: "You have an unfinished quiz.",
      confidence: 0.95, estimated_impact: "medium", estimated_minutes: 10, priority: 10,
    });
    const revCount = (revision.data ?? []).length;
    if (revCount > 0) recos.push({
      action: "do_revision", target: { due_count: revCount },
      reason: `${revCount} spaced-repetition cards are due today.`,
      confidence: 0.9, estimated_impact: "high", estimated_minutes: Math.min(30, revCount),
      priority: 9,
    });
    if ((weak.data ?? []).length) recos.push({
      action: "study_weak_topic", target: weak.data[0],
      reason: `Your weakest concept has mastery ${(Number(weak.data[0].mastery_score ?? 0)*100).toFixed(0)}%.`,
      confidence: 0.85, estimated_impact: "high", estimated_minutes: 20, priority: 8,
    });
    if (mission.data) recos.push({
      action: "continue_daily_mission", target: mission.data.id,
      reason: "Continue today's daily mission.",
      confidence: 0.7, estimated_impact: "medium", estimated_minutes: 25, priority: 6,
    });
    if (!recos.length) recos.push({
      action: "start_new_session",
      reason: "No pending tasks — start a new learning session.",
      confidence: 0.4, estimated_impact: "low", estimated_minutes: 15, priority: 3,
    });
    recos.sort((a, b) => b.priority - a.priority);
    return ok({ next_action: recos[0], alternatives: recos.slice(1) }, undefined, { tool: "recommend_next_action", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const recommendRevisionTool = defineTool({
  name: "recommend_revision",
  title: "Recommend revision",
  description: "Recommend what to revise now based on due spaced-repetition cards and weak concepts.",
  inputSchema: { limit: z.number().int().min(1).max(50).default(10) },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ limit }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const today = todayISO();
    const [due, weak] = await Promise.all([
      safe(supabase.from("smart_flashcard_reviews").select("id,card_id,due_at").lte("due_at", `${today}T23:59:59Z`).order("due_at", { ascending: true }).limit(limit), { data: [] as any[] }),
      safe(supabase.from("user_concept_mastery").select("concept_id,subject,mastery_score").order("mastery_score", { ascending: true }).limit(limit), { data: [] as any[] }),
    ]);
    return ok({
      due_cards: due.data ?? [],
      weak_concepts: weak.data ?? [],
      recommendation: {
        reason: "Prioritize due cards, then weakest concepts.",
        confidence: 0.85,
        estimated_impact: "high",
        estimated_minutes: (due.data ?? []).length + (weak.data ?? []).length * 5,
        priority: 8,
      },
    }, undefined, { tool: "recommend_revision", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const recommendMockTool = defineTool({
  name: "recommend_mock",
  title: "Recommend a mock test",
  description: "Recommend an appropriate mock test based on the student's exam, mastery, and recent quiz accuracy.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async (_i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const [exam, mastery, quizzes] = await Promise.all([
      safe(supabase.from("user_exam_selection").select("*").order("updated_at", { ascending: false }).limit(1).maybeSingle(), { data: null as any }),
      safe(supabase.from("user_concept_mastery").select("mastery_score"), { data: [] as any[] }),
      safe(supabase.from("ai_quiz_attempts").select("score,total_questions").not("completed_at", "is", null).order("completed_at", { ascending: false }).limit(10), { data: [] as any[] }),
    ]);
    const scores = (mastery.data ?? []).map((m: any) => Number(m.mastery_score ?? 0));
    const avg = scores.length ? scores.reduce((a: number, b: number) => a + b, 0) / scores.length : 0.4;
    const acc = (quizzes.data ?? []).length
      ? quizzes.data.reduce((a: number, q: any) => a + (q.score ?? 0) / Math.max(1, q.total_questions ?? 1), 0) / quizzes.data.length
      : 0.5;
    const difficulty = avg > 0.7 && acc > 0.7 ? "hard" : avg > 0.5 ? "medium" : "easy";
    return ok({
      recommendation: {
        action: "generate_mock",
        exam: exam.data?.exam_id ?? null,
        difficulty,
        reason: `Avg mastery ${(avg*100).toFixed(0)}% · recent accuracy ${(acc*100).toFixed(0)}%.`,
        confidence: 0.75, estimated_impact: "high", estimated_minutes: 120, priority: 7,
      },
    }, undefined, { tool: "recommend_mock", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const recommendResourcesTool = defineTool({
  name: "recommend_resources",
  title: "Recommend resources",
  description: "Recommend study resources (notes, PDFs, flashcards) relevant to the student's current subject/chapter or weakest concepts.",
  inputSchema: { subject: z.string().optional(), chapter: z.string().optional(), limit: z.number().int().min(1).max(20).default(10) },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async (i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    async function pick(table: string, cols: string, extra?: (q: any) => any) {
      let q = supabase.from(table).select(cols).order("updated_at", { ascending: false }).limit(i.limit);
      if (i.subject) q = q.eq("subject", i.subject);
      if (i.chapter) q = q.eq("chapter", i.chapter);
      if (extra) q = extra(q);
      const res = await safe(q, { data: [] as any[] });
      return res.data ?? [];
    }
    const [notes, docs, decks] = await Promise.all([
      pick("ai_notes", "id,title,subject,chapter,updated_at"),
      pick("pdf_documents", "id,title,subject,chapter,updated_at"),
      pick("ai_flashcard_decks", "id,title,subject,chapter,updated_at"),
    ]);
    return ok({
      recommendation: {
        reason: i.subject || i.chapter ? "Filtered to your requested scope." : "Most-recent resources in your library.",
        confidence: 0.7, estimated_impact: "medium", estimated_minutes: 30, priority: 5,
      },
      notes, documents: docs, flashcard_decks: decks,
    }, undefined, { tool: "recommend_resources", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const recommendLearningPathTool = defineTool({
  name: "recommend_learning_path",
  title: "Recommend a learning path",
  description: "Recommend an ordered learning path built from the student's weakest concepts.",
  inputSchema: { subject: z.string().optional(), length: z.number().int().min(3).max(20).default(7) },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ subject, length }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    let q = supabase.from("user_concept_mastery").select("concept_id,subject,mastery_score").order("mastery_score", { ascending: true }).limit(length);
    if (subject) q = q.eq("subject", subject);
    const res = await safe(q, { data: [] as any[] });
    const ids = (res.data ?? []).map((r: any) => r.concept_id);
    const conceptsRes = ids.length ? await safe(supabase.from("concepts").select("id,slug,title,subject,chapter,est_minutes").in("id", ids), { data: [] as any[] }) : { data: [] as any[] };
    const byId = new Map((conceptsRes.data ?? []).map((c: any) => [c.id, c]));
    const path = (res.data ?? []).map((r: any, idx: number) => ({ step: idx + 1, mastery: Number(r.mastery_score ?? 0), ...(byId.get(r.concept_id) ?? { id: r.concept_id }) }));
    const total = path.reduce((a: number, p: any) => a + (p.est_minutes ?? 20), 0);
    return ok({
      recommendation: { reason: "Prioritize weakest concepts first.", confidence: 0.75, estimated_impact: "high", estimated_minutes: total, priority: 7 },
      path,
    }, undefined, { tool: "recommend_learning_path", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});
