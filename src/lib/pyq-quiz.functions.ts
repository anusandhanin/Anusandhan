// Slice 7 — Quiz Studio × PYQ Intelligence (server-fn wrappers).
//
// Thin auth-protected wrappers around buildPyqQuizCore. Handlers only
// reference imported helpers so the serverfn-split transform stays safe.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const QuizModeEnum = z.enum([
  "high_yield",
  "frequent",
  "trending",
  "weak",
  "revision",
  "variants",
  "adaptive_mixed",
  "last_5_years",
  "chapter_focus",
  "topic_focus",
]);

const BuildInput = z.object({
  exam_id: z.string().uuid(),
  mode: QuizModeEnum,
  count: z.number().int().min(5).max(50).default(15),
  subject_id: z.string().uuid().nullable().optional(),
  chapter_id: z.string().uuid().nullable().optional(),
  topic_id: z.string().uuid().nullable().optional(),
  seed_question_id: z.string().uuid().nullable().optional(),
  year_from: z.number().int().nullable().optional(),
  year_to: z.number().int().nullable().optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).nullable().optional(),
  exclude_recent_days: z.number().int().min(0).max(90).default(14),
});

export const buildPyqQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => BuildInput.parse(i))
  .handler(async ({ data, context }) => {
    const { buildPyqQuizCore } = await import("@/lib/pyq-quiz.server");
    const args = { ...data };
    // last_5_years — auto-narrow window unless caller overrode.
    if (args.mode === "last_5_years" && args.year_from == null) {
      const nowY = new Date().getUTCFullYear();
      args.year_from = nowY - 5;
    }
    return buildPyqQuizCore(context.supabase, context.userId, args);
  });

const LogInput = z.object({
  exam_id: z.string().uuid(),
  mode: QuizModeEnum,
  quiz_id: z.string().uuid().nullable().optional(),
  count: z.number().int().min(0).max(100),
  pyqs_analyzed: z.number().int().min(0),
  concepts_covered: z.number().int().min(0),
  coverage_score: z.number().min(0).max(1).default(0),
  adaptive: z.boolean().default(false),
});

export const logPyqQuizGeneration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => LogInput.parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("learning_events").insert({
      user_id: context.userId,
      event_type: "pyq_quiz_generated",
      payload: data as unknown as Record<string, unknown>,
    } as never);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });

const InsightsInput = z.object({
  exam_id: z.string().uuid().optional(),
  question_id: z.string().uuid(),
  limit: z.number().int().min(1).max(20).default(6),
});

export const pyqQuizInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => InsightsInput.parse(i))
  .handler(async ({ data, context }) => {
    // Load the seed question so we know its concept/chapter/topic.
    const { data: seed } = await context.supabase
      .from("pyq_questions")
      .select("id,stem,concept_id,chapter_id,topic_id,exam_id,year,marks,difficulty")
      .eq("id", data.question_id)
      .maybeSingle();
    if (!seed) return { seed: null, similar: [], history: null };

    const seedRow = seed as {
      id: string; stem: string; concept_id: string | null; chapter_id: string | null;
      topic_id: string | null; exam_id: string; year: number | null; marks: number | null; difficulty: string;
    };

    // Related PYQs (same concept or topic, exclude self).
    let related = context.supabase
      .from("pyq_questions")
      .select("id,stem,year,difficulty,marks,question_type,concept_id,topic_id,chapter_id")
      .neq("id", seedRow.id)
      .eq("exam_id", data.exam_id ?? seedRow.exam_id)
      .order("year", { ascending: false })
      .limit(data.limit);
    if (seedRow.concept_id) related = related.eq("concept_id", seedRow.concept_id);
    else if (seedRow.topic_id) related = related.eq("topic_id", seedRow.topic_id);
    else if (seedRow.chapter_id) related = related.eq("chapter_id", seedRow.chapter_id);
    const { data: similar } = await related;

    // Historical importance (frequency + trend) via aggregate table.
    let hist = null as null | {
      frequency: number; predicted_importance: number; trend_slope: number;
      last_seen_year: number | null; recommended_priority: "high" | "medium" | "low";
    };
    if (seedRow.concept_id) {
      const { data: w } = await context.supabase
        .from("pyq_concept_weights")
        .select("frequency,predicted_importance,trend_slope,last_seen_year")
        .eq("exam_id", seedRow.exam_id)
        .eq("concept_id", seedRow.concept_id)
        .maybeSingle();
      if (w) {
        const row = w as { frequency: number; predicted_importance: number; trend_slope: number; last_seen_year: number | null };
        const imp = Number(row.predicted_importance ?? 0);
        hist = {
          frequency: Number(row.frequency ?? 0),
          predicted_importance: imp,
          trend_slope: Number(row.trend_slope ?? 0),
          last_seen_year: row.last_seen_year,
          recommended_priority: imp >= 0.7 ? "high" : imp >= 0.4 ? "medium" : "low",
        };
      }
    }

    return { seed: seedRow, similar: similar ?? [], history: hist };
  });
