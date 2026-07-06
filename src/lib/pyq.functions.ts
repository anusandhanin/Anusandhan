// PYQ Engine server functions — Slice 2.1
// Browse/filter/search, bookmarks, flags, adaptive practice sessions.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

type PyqQuestion = Database["public"]["Tables"]["pyq_questions"]["Row"];
type PyqSession = Database["public"]["Tables"]["pyq_practice_sessions"]["Row"];

// ---------- List / search ----------
const ListInput = z.object({
  examId: z.string().uuid().optional(),
  year: z.number().int().optional(),
  subject: z.string().optional(),
  chapter: z.string().optional(),
  topic: z.string().optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
  source: z.enum(["official", "ai", "any"]).default("any"),
  search: z.string().max(200).optional(),
  bookmarkedOnly: z.boolean().default(false),
  limit: z.number().int().min(1).max(100).default(30),
  offset: z.number().int().min(0).default(0),
});

export const listPyqs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ListInput.parse(input))
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("pyq_questions")
      .select("id, exam_id, subject, chapter, topic, question_type, stem, difficulty, year, marks, tags, source, is_ai_generated, paper_id", { count: "exact" })
      .order("year", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .range(data.offset, data.offset + data.limit - 1);

    if (data.examId) q = q.eq("exam_id", data.examId);
    if (data.year) q = q.eq("year", data.year);
    if (data.subject) q = q.eq("subject", data.subject);
    if (data.chapter) q = q.eq("chapter", data.chapter);
    if (data.topic) q = q.eq("topic", data.topic);
    if (data.difficulty) q = q.eq("difficulty", data.difficulty);
    if (data.source === "official") q = q.eq("is_ai_generated", false);
    if (data.source === "ai") q = q.eq("is_ai_generated", true);
    if (data.search) q = q.ilike("stem", `%${data.search}%`);

    if (data.bookmarkedOnly) {
      const { data: bm } = await context.supabase
        .from("pyq_bookmarks").select("question_id").eq("user_id", context.userId);
      const ids = (bm ?? []).map((b) => b.question_id);
      if (ids.length === 0) return { items: [], total: 0, facets: emptyFacets() };
      q = q.in("id", ids);
    }

    const { data: rows, error, count } = await q;
    if (error) throw new Error(error.message);

    // Facets — subjects/years/chapters for the current filter set (exam-scoped)
    let facetsQ = context.supabase.from("pyq_questions").select("subject, year, chapter, difficulty");
    if (data.examId) facetsQ = facetsQ.eq("exam_id", data.examId);
    const { data: facetRows } = await facetsQ.limit(2000);
    const facets = buildFacets(facetRows ?? []);

    return { items: rows ?? [], total: count ?? 0, facets };
  });

function emptyFacets() {
  return { subjects: [], years: [], chapters: [], difficulties: [] as string[] };
}
function buildFacets(rows: Array<{ subject: string | null; year: number | null; chapter: string | null; difficulty: string | null }>) {
  const s = new Set<string>(), y = new Set<number>(), c = new Set<string>(), d = new Set<string>();
  for (const r of rows) {
    if (r.subject) s.add(r.subject);
    if (r.year) y.add(r.year);
    if (r.chapter) c.add(r.chapter);
    if (r.difficulty) d.add(r.difficulty);
  }
  return {
    subjects: [...s].sort(),
    years: [...y].sort((a, b) => b - a),
    chapters: [...c].sort(),
    difficulties: [...d].sort(),
  };
}

// ---------- Single question ----------
export const getPyq = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("pyq_questions").select("*").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Question not found");
    const [{ data: bm }, { data: fl }] = await Promise.all([
      context.supabase.from("pyq_bookmarks").select("id").eq("user_id", context.userId).eq("question_id", data.id).maybeSingle(),
      context.supabase.from("pyq_flags").select("flag_type").eq("user_id", context.userId).eq("question_id", data.id),
    ]);
    return { question: row as PyqQuestion, bookmarked: !!bm, flags: (fl ?? []).map((f) => f.flag_type) };
  });

// ---------- Bookmarks ----------
export const toggleBookmark = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ questionId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: existing } = await context.supabase
      .from("pyq_bookmarks").select("id").eq("user_id", context.userId).eq("question_id", data.questionId).maybeSingle();
    if (existing) {
      await context.supabase.from("pyq_bookmarks").delete().eq("id", existing.id);
      return { bookmarked: false };
    }
    const { error } = await context.supabase.from("pyq_bookmarks")
      .insert({ user_id: context.userId, question_id: data.questionId });
    if (error) throw new Error(error.message);
    return { bookmarked: true };
  });

// ---------- Flag / mark for review ----------
export const toggleFlag = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    questionId: z.string().uuid(),
    flagType: z.enum(["review", "issue", "weak_topic"]).default("review"),
    reason: z.string().max(500).optional(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: existing } = await context.supabase.from("pyq_flags")
      .select("id").eq("user_id", context.userId).eq("question_id", data.questionId).eq("flag_type", data.flagType).maybeSingle();
    if (existing) {
      await context.supabase.from("pyq_flags").delete().eq("id", existing.id);
      return { flagged: false };
    }
    const { error } = await context.supabase.from("pyq_flags").insert({
      user_id: context.userId, question_id: data.questionId, flag_type: data.flagType, reason: data.reason,
    });
    if (error) throw new Error(error.message);
    return { flagged: true };
  });

// ---------- Save AI-generated practice questions ----------
const AiQuestionSchema = z.object({
  stem: z.string().min(3).max(4000),
  options: z.array(z.string()).min(2).max(6),
  correctIndex: z.number().int().min(0).max(5),
  explanation: z.string().max(4000).optional().default(""),
  difficulty: z.enum(["easy", "medium", "hard"]).optional().default("medium"),
});

export const savePyqAiQuestions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    examId: z.string().uuid(),
    subject: z.string().max(200).optional(),
    chapter: z.string().max(200).optional(),
    topic: z.string().max(200).optional(),
    year: z.number().int().optional(),
    aiModel: z.string().max(80).optional(),
    questions: z.array(AiQuestionSchema).min(1).max(50),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const rows = data.questions.map((q) => ({
      exam_id: data.examId,
      subject: data.subject ?? null,
      chapter: data.chapter ?? null,
      topic: data.topic ?? null,
      year: data.year ?? null,
      question_type: "mcq_single" as const,
      stem: q.stem,
      options: q.options.map((text, i) => ({ key: String.fromCharCode(65 + i), text })),
      correct_answer: [String.fromCharCode(65 + q.correctIndex)],
      explanation: q.explanation,
      difficulty: q.difficulty,
      is_ai_generated: true,
      ai_model: data.aiModel ?? null,
      source: "AI Practice",
      created_by: context.userId,
      tags: [] as string[],
    }));
    const { data: inserted, error } = await context.supabase.from("pyq_questions").insert(rows).select("id");
    if (error) throw new Error(error.message);
    return { ids: (inserted ?? []).map((r) => r.id) };
  });

// ---------- Session lifecycle ----------
const StartSessionInput = z.object({
  mode: z.enum(["single", "mini", "practice", "full", "paper"]),
  examId: z.string().uuid().optional(),
  source: z.enum(["official", "ai", "mixed"]).default("mixed"),
  isTimed: z.boolean().default(false),
  timeLimitSeconds: z.number().int().optional(),
  filters: z.object({
    year: z.number().int().optional(),
    subject: z.string().optional(),
    chapter: z.string().optional(),
    topic: z.string().optional(),
    difficulty: z.enum(["easy", "medium", "hard"]).optional(),
    paperId: z.string().uuid().optional(),
  }).default({}),
  // If the client pre-built the question set (AI practice, bookmarked-only, etc.)
  questionIds: z.array(z.string().uuid()).max(200).optional(),
});

const MODE_SIZE: Record<string, number> = { single: 1, mini: 5, practice: 10, full: 20, paper: 100 };

export const startPyqSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => StartSessionInput.parse(input))
  .handler(async ({ data, context }) => {
    let questionIds = data.questionIds ?? [];
    if (questionIds.length === 0) {
      let q = context.supabase.from("pyq_questions").select("id");
      if (data.examId) q = q.eq("exam_id", data.examId);
      if (data.filters.year) q = q.eq("year", data.filters.year);
      if (data.filters.subject) q = q.eq("subject", data.filters.subject);
      if (data.filters.chapter) q = q.eq("chapter", data.filters.chapter);
      if (data.filters.topic) q = q.eq("topic", data.filters.topic);
      if (data.filters.difficulty) q = q.eq("difficulty", data.filters.difficulty);
      if (data.filters.paperId) q = q.eq("paper_id", data.filters.paperId);
      if (data.source === "official") q = q.eq("is_ai_generated", false);
      if (data.source === "ai") q = q.eq("is_ai_generated", true);
      const size = MODE_SIZE[data.mode] ?? 10;
      const { data: rows, error } = await q.limit(size * 3);
      if (error) throw new Error(error.message);
      // shuffle and truncate
      const pool = [...(rows ?? [])].sort(() => Math.random() - 0.5).slice(0, size);
      questionIds = pool.map((r) => r.id);
    }
    if (questionIds.length === 0) throw new Error("No questions match those filters yet. Try widening them or switch to AI Practice.");

    const totalQuestions = questionIds.length;
    const timeLimit = data.isTimed ? (data.timeLimitSeconds ?? totalQuestions * 90) : null;

    const { data: session, error } = await context.supabase
      .from("pyq_practice_sessions")
      .insert({
        user_id: context.userId,
        exam_id: data.examId ?? null,
        mode: data.mode,
        source: data.source,
        is_timed: data.isTimed,
        time_limit_seconds: timeLimit,
        filters: data.filters as unknown as Record<string, unknown>,
        question_ids: questionIds,
        total_questions: totalQuestions,
        max_score: totalQuestions,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { sessionId: session.id, total: totalQuestions };
  });

export const getPyqSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: session, error } = await context.supabase
      .from("pyq_practice_sessions").select("*").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!session) throw new Error("Session not found");
    const ids = (session.question_ids ?? []) as string[];
    const [{ data: questions }, { data: attempts }] = await Promise.all([
      context.supabase.from("pyq_questions")
        .select("id, stem, options, question_type, difficulty, subject, chapter, topic, marks, negative_marks, explanation, correct_answer, is_ai_generated, source, year")
        .in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]),
      context.supabase.from("pyq_session_attempts")
        .select("*").eq("session_id", data.id),
    ]);
    // Preserve session order
    const byId = new Map((questions ?? []).map((q) => [q.id, q]));
    const orderedQuestions = ids.map((id) => byId.get(id)).filter(Boolean);
    return { session: session as PyqSession, questions: orderedQuestions, attempts: attempts ?? [] };
  });

export const saveAttempt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    sessionId: z.string().uuid(),
    questionId: z.string().uuid(),
    questionIndex: z.number().int().min(0),
    userAnswer: z.unknown().nullable(),
    isSkipped: z.boolean().default(false),
    isFlagged: z.boolean().default(false),
    timeTakenSeconds: z.number().int().min(0).default(0),
    confidence: z.enum(["guessing", "unsure", "confident", "very_confident"]).optional(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    // Look up correct answer
    const { data: q } = await context.supabase
      .from("pyq_questions").select("correct_answer, marks, negative_marks").eq("id", data.questionId).single();
    const isCorrect = evaluateAnswer(data.userAnswer, q?.correct_answer);
    const marks = data.isSkipped ? 0 : isCorrect ? Number(q?.marks ?? 1) : -Number(q?.negative_marks ?? 0);

    const { error } = await context.supabase.from("pyq_session_attempts").upsert({
      session_id: data.sessionId,
      user_id: context.userId,
      question_id: data.questionId,
      question_index: data.questionIndex,
      user_answer: (data.userAnswer as unknown) as Record<string, unknown> | null,
      is_correct: data.isSkipped ? null : isCorrect,
      is_skipped: data.isSkipped,
      is_flagged: data.isFlagged,
      time_taken_seconds: data.timeTakenSeconds,
      confidence: data.confidence ?? null,
      marks_awarded: marks,
      answered_at: data.isSkipped ? null : new Date().toISOString(),
    }, { onConflict: "session_id,question_id" });
    if (error) throw new Error(error.message);
    return { ok: true, isCorrect: data.isSkipped ? null : isCorrect, marks };
  });

function evaluateAnswer(user: unknown, correct: unknown): boolean {
  if (user == null || correct == null) return false;
  const norm = (v: unknown): string => JSON.stringify(Array.isArray(v) ? [...v].sort() : v);
  return norm(user) === norm(correct);
}

export const submitPyqSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ sessionId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: session } = await context.supabase.from("pyq_practice_sessions")
      .select("*").eq("id", data.sessionId).eq("user_id", context.userId).single();
    if (!session) throw new Error("Session not found");

    const ids = (session.question_ids ?? []) as string[];
    const [{ data: attempts }, { data: questions }] = await Promise.all([
      context.supabase.from("pyq_session_attempts").select("*").eq("session_id", data.sessionId),
      context.supabase.from("pyq_questions").select("id, subject, chapter, topic, marks, negative_marks").in("id", ids),
    ]);
    const qMap = new Map((questions ?? []).map((q) => [q.id, q]));

    let correct = 0, wrong = 0, skipped = 0, totalTime = 0, score = 0, maxScore = 0;
    const topicAgg: Record<string, { correct: number; total: number; times: number[] }> = {};
    for (const q of questions ?? []) {
      maxScore += Number(q.marks ?? 1);
    }
    for (const a of attempts ?? []) {
      const q = qMap.get(a.question_id);
      const topicKey = q?.topic || q?.chapter || q?.subject || "General";
      if (!topicAgg[topicKey]) topicAgg[topicKey] = { correct: 0, total: 0, times: [] };
      topicAgg[topicKey].total++;
      topicAgg[topicKey].times.push(a.time_taken_seconds ?? 0);
      totalTime += a.time_taken_seconds ?? 0;
      if (a.is_skipped) { skipped++; continue; }
      if (a.is_correct) { correct++; topicAgg[topicKey].correct++; }
      else wrong++;
      score += Number(a.marks_awarded ?? 0);
    }
    const unattempted = ids.length - correct - wrong - skipped;
    skipped += Math.max(0, unattempted);

    const accuracy = ids.length ? correct / ids.length : 0;
    const avgTime = ids.length ? totalTime / ids.length : 0;

    const topicBreakdown = Object.fromEntries(
      Object.entries(topicAgg).map(([k, v]) => [k, {
        correct: v.correct, total: v.total,
        accuracy: v.total ? v.correct / v.total : 0,
        avgTime: v.times.length ? v.times.reduce((a, b) => a + b, 0) / v.times.length : 0,
      }]),
    );
    const weak = Object.entries(topicBreakdown)
      .filter(([, v]) => v.total >= 1 && v.accuracy < 0.5).map(([k, v]) => ({ topic: k, ...v }));
    const strong = Object.entries(topicBreakdown)
      .filter(([, v]) => v.total >= 1 && v.accuracy >= 0.75).map(([k, v]) => ({ topic: k, ...v }));

    // Rough exam readiness: blend of accuracy and coverage
    const readiness = Math.round((accuracy * 0.7 + Math.min(1, ids.length / 20) * 0.3) * 100) / 100;

    const { error } = await context.supabase.from("pyq_practice_sessions").update({
      status: "submitted",
      submitted_at: new Date().toISOString(),
      duration_seconds: totalTime,
      answered_count: correct + wrong,
      correct_count: correct,
      wrong_count: wrong,
      skipped_count: skipped,
      score, max_score: maxScore,
      accuracy, avg_time_per_question: avgTime,
      weak_topics: weak, strong_topics: strong,
      topic_breakdown: topicBreakdown,
      predicted_readiness: readiness,
      report: {
        generatedAt: new Date().toISOString(),
        recommendation: weak.length
          ? `Focus revision on ${weak.slice(0, 3).map((w) => w.topic).join(", ")}.`
          : "Great work — extend to a longer session or a full paper next.",
      },
    }).eq("id", data.sessionId);
    if (error) throw new Error(error.message);

    return {
      ok: true,
      score, maxScore, accuracy, correct, wrong, skipped,
      avgTime, weak, strong, readiness,
      topicBreakdown,
    };
  });

export const listMySessions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ limit: z.number().int().min(1).max(50).default(10) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("pyq_practice_sessions")
      .select("id, mode, source, status, total_questions, correct_count, wrong_count, skipped_count, score, max_score, accuracy, created_at, submitted_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    return { items: rows ?? [] };
  });
