// Slice 9 — Study Planner × PYQ Intelligence (server-fn wrappers).

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const PlanModeEnum = z.enum([
  "full_exam", "chapter", "topic", "weak_recovery",
  "last_30", "last_7", "weekend_intensive",
  "daily_adaptive", "revision_sprint", "mock_recovery",
]);

const BuildInput = z.object({
  exam_id: z.string().uuid(),
  mode: PlanModeEnum,
  daily_minutes: z.number().int().min(15).max(240).default(60),
  horizon_days: z.number().int().min(1).max(90).default(14),
  start_date: z.string().nullable().optional(),
  exam_date: z.string().nullable().optional(),
  subject_id: z.string().uuid().nullable().optional(),
  chapter_id: z.string().uuid().nullable().optional(),
  topic_id: z.string().uuid().nullable().optional(),
  weekends_only: z.boolean().nullable().optional(),
});

export const buildStudyPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => BuildInput.parse(i))
  .handler(async ({ data, context }) => {
    const { buildStudyPlanCore } = await import("@/lib/pyq-planner.server");
    return buildStudyPlanCore(context.supabase, context.userId, {
      exam_id: data.exam_id,
      mode: data.mode,
      daily_minutes: data.daily_minutes,
      horizon_days: data.horizon_days,
      start_date: data.start_date ?? null,
      exam_date: data.exam_date ?? null,
      subject_id: data.subject_id ?? null,
      chapter_id: data.chapter_id ?? null,
      topic_id: data.topic_id ?? null,
      weekends_only: data.weekends_only ?? false,
    });
  });

const ReplanInput = z.object({
  plan: z.any(),
  event: z.discriminatedUnion("type", [
    z.object({ type: z.literal("completed"), session_id: z.string(), covered_concept_ids: z.array(z.string().uuid()) }),
    z.object({ type: z.literal("skipped"), session_id: z.string() }),
    z.object({ type: z.literal("quiz_poor"), concept_ids: z.array(z.string().uuid()), score: z.number().min(0).max(1) }),
    z.object({ type: z.literal("mastery_improved"), concept_ids: z.array(z.string().uuid()) }),
    z.object({ type: z.literal("mock_finished"), weak_concept_ids: z.array(z.string().uuid()), readiness: z.number().min(0).max(1) }),
  ]),
});

export const replanStudyPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => ReplanInput.parse(i))
  .handler(async ({ data }) => {
    const { replanCore } = await import("@/lib/pyq-planner.server");
    return replanCore({ plan: data.plan, event: data.event });
  });

const LogInput = z.object({
  exam_id: z.string().uuid(),
  mode: PlanModeEnum,
  session_count: z.number().int().min(0),
  concept_count: z.number().int().min(0),
  total_minutes: z.number().int().min(0),
  coverage_by_importance: z.number().min(0).max(1),
  readiness_estimate: z.number().min(0).max(1),
  is_replan: z.boolean().default(false),
});

export const logStudyPlanGeneration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => LogInput.parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("learning_events").insert({
      user_id: context.userId,
      event_type: data.is_replan ? "pyq_study_plan_replan" : "pyq_study_plan_generated",
      payload: data as unknown as Record<string, unknown>,
    } as never);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });
