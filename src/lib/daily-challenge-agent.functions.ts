// Daily Challenge Agent — typed server function wrapper.
//
// Non-breaking additive endpoint. Runs the Daily Challenge agent with
// caller-provided student context + history.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({
  now: z.string().optional(),
  exam: z.string().min(1),
  mode: z.enum(["quick", "standard", "deep"]).default("standard"),
  class_or_level: z.string().optional(),
  board: z.string().optional(),
  preparation_level: z.enum(["beginner", "intermediate", "advanced"]).optional(),
  weak_topics: z.array(z.string()).optional(),
  strong_topics: z.array(z.string()).optional(),
  recent_accuracy_pct: z.number().min(0).max(100).optional(),
  streak_days: z.number().int().min(0).optional(),
  confidence: z.number().min(0).max(1).optional(),
  time_available_min: z.number().int().optional(),
  current_chapter: z.string().optional(),
  upcoming_exam_days: z.number().int().optional(),
  past_challenge_ids: z.array(z.string()).optional(),
  past_challenge_types: z.array(z.string()).optional(),
  past_question_fingerprints: z.array(z.string()).optional(),
  recent_mistakes: z
    .array(z.object({ topic: z.string(), concept: z.string() }))
    .optional(),
  current_affairs: z
    .array(z.object({ headline: z.string(), date: z.string(), source: z.string() }))
    .optional(),
});

export const runDailyChallenge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => Input.parse(i))
  .handler(async ({ data, context }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");

    const { runDailyChallengeAgent } = await import(
      "@/lib/daily-challenge-agent.server"
    );

    const evidence = {
      now: data.now ?? new Date().toISOString(),
      student: {
        id: context.userId,
        exam: data.exam,
        class_or_level: data.class_or_level,
        board: data.board,
        preparation_level: data.preparation_level,
        weak_topics: data.weak_topics,
        strong_topics: data.strong_topics,
        recent_accuracy_pct: data.recent_accuracy_pct,
        streak_days: data.streak_days,
        confidence: data.confidence,
        time_available_min: data.time_available_min,
        current_chapter: data.current_chapter,
        upcoming_exam_days: data.upcoming_exam_days,
      },
      history: {
        past_challenge_ids: data.past_challenge_ids,
        past_challenge_types: data.past_challenge_types,
        past_question_fingerprints: data.past_question_fingerprints,
        recent_mistakes: data.recent_mistakes,
      },
      mode: data.mode,
      current_affairs: data.current_affairs,
    };

    const { bundle } = await runDailyChallengeAgent(evidence, apiKey);
    return bundle;
  });
