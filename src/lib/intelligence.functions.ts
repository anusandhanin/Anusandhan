// Phase 13 — AI Learning Intelligence Suite server functions.
// Mistake Book, Confidence Meter, Learning Timeline, Weekly Report, Concept Comparator.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

type Ctx = { supabase: import("@supabase/supabase-js").SupabaseClient; userId: string };

// ─── Mistake Book ──────────────────────────────────────────────────────────

export type Mistake = {
  id: string;
  quiz_id: string | null;
  question_id: string | null;
  question_text: string;
  correct_answer: string | null;
  user_answer: string | null;
  subject: string | null;
  chapter: string | null;
  concept_id: string | null;
  mistake_type: string;
  difficulty: number;
  frequency: number;
  last_seen_at: string;
  next_review_at: string;
  mastery: number;
  explanation: string | null;
  resolved_at: string | null;
  created_at: string;
};

export const listMistakes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Mistake[]> => {
    const { supabase, userId } = context as Ctx;
    const { data, error } = await supabase
      .from("mistakes")
      .select("id, quiz_id, question_id, question_text, correct_answer, user_answer, subject, chapter, concept_id, mistake_type, difficulty, frequency, last_seen_at, next_review_at, mastery, explanation, resolved_at, created_at")
      .eq("user_id", userId)
      .order("next_review_at", { ascending: true })
      .limit(500);
    if (error) throw new Error(error.message);
    return (data ?? []) as Mistake[];
  });

export const resolveMistake = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), resolved: z.boolean().default(true) }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as Ctx;
    const patch = data.resolved
      ? { resolved_at: new Date().toISOString(), mastery: 1, next_review_at: new Date(Date.now() + 14 * 864e5).toISOString() }
      : { resolved_at: null, mastery: 0 };
    const { error } = await supabase.from("mistakes").update(patch).eq("id", data.id).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteMistake = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as Ctx;
    const { error } = await supabase.from("mistakes").delete().eq("id", data.id).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ─── Confidence Meter ──────────────────────────────────────────────────────

export const logAnswerConfidence = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      attempt_id: z.string().uuid().nullable().optional(),
      question_id: z.string().uuid().nullable().optional(),
      confidence: z.enum(["very_confident", "confident", "unsure", "guessing"]),
      was_correct: z.boolean(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as Ctx;
    const { error } = await supabase.from("answer_confidence").insert({
      user_id: userId,
      attempt_id: data.attempt_id ?? null,
      question_id: data.question_id ?? null,
      confidence: data.confidence,
      was_correct: data.was_correct,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ─── Learning Timeline ─────────────────────────────────────────────────────

export type TimelineEvent = {
  at: string;
  kind: "quiz_completed" | "mistake" | "note_created" | "flashcard_reviewed" | "session" | "mastery_updated";
  title: string;
  detail: string | null;
  subject: string | null;
};

export const getTimeline = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ limit: z.number().int().min(1).max(300).default(80), subject: z.string().nullable().optional() }).parse(i),
  )
  .handler(async ({ data, context }): Promise<TimelineEvent[]> => {
    const { supabase } = context as Ctx;
    const { data: rows, error } = await supabase.rpc("get_learning_timeline", {
      _limit: data.limit,
      _subject: data.subject ?? null,
    });
    if (error) throw new Error(error.message);
    return (rows ?? []) as TimelineEvent[];
  });

// ─── Weekly Report + Study Story ───────────────────────────────────────────

export type WeeklyReport = {
  since: string;
  topics_studied: string[];
  quiz: { attempts: number; correct: number; total: number; accuracy: number };
  mistakes: { new: number; resolved: number };
  flashcards_reviewed: number;
  study_minutes: number;
  concepts_mastered: number;
  strong_subjects: { subject: string; mastery: number }[];
  weak_subjects: { subject: string; mastery: number }[];
  confidence: {
    very_confident_correct?: number;
    very_confident_wrong?: number;
    guessing_correct?: number;
    guessing_wrong?: number;
    total?: number;
  };
};

export const getWeeklyReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<WeeklyReport> => {
    const { supabase } = context as Ctx;
    const { data, error } = await supabase.rpc("generate_weekly_report");
    if (error) throw new Error(error.message);
    return data as unknown as WeeklyReport;
  });

/** Compose the "Study Story" narrative from a weekly report. Pure and cheap. */
export function buildStudyStory(r: WeeklyReport): string {
  if (!r) return "Your story will appear after your first week of study.";
  const bits: string[] = [];
  if (r.concepts_mastered) bits.push(`mastered ${r.concepts_mastered} concept${r.concepts_mastered === 1 ? "" : "s"}`);
  if (r.flashcards_reviewed) bits.push(`reviewed ${r.flashcards_reviewed} flashcards`);
  if (r.quiz?.attempts) bits.push(`solved ${r.quiz.correct}/${r.quiz.total} quiz questions (${r.quiz.accuracy}%)`);
  if (r.study_minutes) bits.push(`focused for ${r.study_minutes} minutes`);
  if (r.mistakes?.resolved) bits.push(`turned ${r.mistakes.resolved} past mistakes into wins`);
  if (!bits.length) return "This week was quiet — a great time to start a small session and build momentum.";
  const strong = r.strong_subjects?.[0];
  const tail = strong ? ` Your strongest subject this week: ${strong.subject}.` : "";
  return `This week you ${bits.join(", ")}.${tail}`;
}

// ─── Concept Comparator ────────────────────────────────────────────────────

export type ConceptComparison = {
  a: string;
  b: string;
  definitions: { a: string; b: string };
  key_differences: { aspect: string; a: string; b: string }[];
  similarities: string[];
  examples: { a: string; b: string };
  memory_tricks: string[];
  common_confusions: string[];
  exam_questions: string[];
  real_life: string[];
};

const ComparisonSchema = {
  type: "object",
  required: ["a", "b", "definitions", "key_differences", "similarities", "examples", "memory_tricks", "common_confusions", "exam_questions", "real_life"],
  properties: {
    a: { type: "string" },
    b: { type: "string" },
    definitions: {
      type: "object", required: ["a", "b"],
      properties: { a: { type: "string" }, b: { type: "string" } },
    },
    key_differences: {
      type: "array", maxItems: 8,
      items: {
        type: "object", required: ["aspect", "a", "b"],
        properties: { aspect: { type: "string" }, a: { type: "string" }, b: { type: "string" } },
      },
    },
    similarities: { type: "array", maxItems: 6, items: { type: "string" } },
    examples: {
      type: "object", required: ["a", "b"],
      properties: { a: { type: "string" }, b: { type: "string" } },
    },
    memory_tricks: { type: "array", maxItems: 4, items: { type: "string" } },
    common_confusions: { type: "array", maxItems: 4, items: { type: "string" } },
    exam_questions: { type: "array", maxItems: 4, items: { type: "string" } },
    real_life: { type: "array", maxItems: 4, items: { type: "string" } },
  },
};

export const compareConcepts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      a: z.string().min(1).max(120),
      b: z.string().min(1).max(120),
      exam: z.string().max(40).optional(),
    }).parse(i),
  )
  .handler(async ({ data }): Promise<ConceptComparison> => {
    const { runResilient, newTraceId } = await import("@/server/ai/resilience.server");
    const { chainFor } = await import("@/server/ai/routing.server");
    const system = `You are Raman, a master teacher. Produce a rigorous, exam-grade side-by-side comparison of two concepts. Be precise, concrete, and educational. Prefer physics/chemistry/biology/math conventions where relevant.${data.exam ? ` Tune examples toward ${data.exam}.` : ""}`;
    const user = `Compare "${data.a}" and "${data.b}". Return only the structured JSON — no prose. Fill every field with accurate content.`;
    const traceId = newTraceId();
    const chain = chainFor("explain");
    return runResilient(
      { traceId, kind: "explain", chain, attempted: [], retryCount: 0, fallbackCount: 0 },
      (provider) => provider.json<ConceptComparison>({
        messages: [{ role: "user", content: user }],
        system,
        schema: ComparisonSchema,
        temperature: 0.3,
      }),
    );
  });

// ─── Mistake Book v2 — bulk + practice ─────────────────────────────────────

export const bulkResolveMistakes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ ids: z.array(z.string().uuid()).min(1).max(200), resolved: z.boolean().default(true) }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as Ctx;
    const patch = data.resolved
      ? { resolved_at: new Date().toISOString(), mastery: 1, next_review_at: new Date(Date.now() + 14 * 864e5).toISOString() }
      : { resolved_at: null, mastery: 0 };
    const { error } = await supabase.from("mistakes").update(patch).in("id", data.ids).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true, count: data.ids.length };
  });

export const bulkDeleteMistakes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ ids: z.array(z.string().uuid()).min(1).max(200) }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as Ctx;
    const { error } = await supabase.from("mistakes").delete().in("id", data.ids).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true, count: data.ids.length };
  });

// Practice-mode outcome: bumps mastery and reschedules next_review.
export const recordMistakePractice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ id: z.string().uuid(), outcome: z.enum(["got_it", "still_learning"]) }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as Ctx;
    const { data: row, error: e0 } = await supabase.from("mistakes")
      .select("mastery, frequency").eq("id", data.id).eq("user_id", userId).maybeSingle();
    if (e0 || !row) throw new Error(e0?.message || "Mistake not found");
    const cur = Number(row.mastery ?? 0);
    const next = data.outcome === "got_it" ? Math.min(1, cur + 0.25) : Math.max(0, cur - 0.1);
    const days = data.outcome === "got_it" ? Math.max(2, Math.round((next * 14) + 1)) : 1;
    const patch: Record<string, unknown> = {
      mastery: next,
      last_seen_at: new Date().toISOString(),
      next_review_at: new Date(Date.now() + days * 864e5).toISOString(),
    };
    if (next >= 0.9) patch.resolved_at = new Date().toISOString();
    else patch.resolved_at = null;
    const { error } = await supabase.from("mistakes").update(patch).eq("id", data.id).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { mastery: next };
  });
