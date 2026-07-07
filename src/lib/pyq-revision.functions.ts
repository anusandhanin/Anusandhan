// Slice 8 — Revision Studio × PYQ Intelligence (server-fn wrappers).

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const RevisionModeEnum = z.enum([
  "high_yield",
  "weak",
  "missed",
  "similar_clusters",
  "last_minute",
  "spaced",
  "chapter",
  "topic",
  "exam_sprint",
  "adaptive",
]);

const BuildInput = z.object({
  exam_id: z.string().uuid(),
  mode: RevisionModeEnum,
  target_minutes: z.number().int().min(10).max(180).default(45),
  subject_id: z.string().uuid().nullable().optional(),
  chapter_id: z.string().uuid().nullable().optional(),
  topic_id: z.string().uuid().nullable().optional(),
  exam_date: z.string().nullable().optional(),
  include_variants: z.boolean().nullable().optional(),
  max_concepts: z.number().int().min(3).max(40).default(20),
});

export const buildRevisionPack = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => BuildInput.parse(i))
  .handler(async ({ data, context }) => {
    const { buildRevisionPackCore } = await import("@/lib/pyq-revision.server");
    return buildRevisionPackCore(context.supabase, context.userId, {
      exam_id: data.exam_id,
      mode: data.mode,
      target_minutes: data.target_minutes,
      subject_id: data.subject_id ?? null,
      chapter_id: data.chapter_id ?? null,
      topic_id: data.topic_id ?? null,
      exam_date: data.exam_date ?? null,
      include_variants: data.include_variants ?? undefined,
      max_concepts: data.max_concepts,
    });
  });

const CompletionInput = z.object({
  pack: z.any(),
  covered_concept_ids: z.array(z.string().uuid()),
});

export const revisionCompletion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => CompletionInput.parse(i))
  .handler(async ({ data }) => {
    const { analyzeCompletion } = await import("@/lib/pyq-revision.server");
    return analyzeCompletion(data.pack, data.covered_concept_ids);
  });

const LogInput = z.object({
  exam_id: z.string().uuid(),
  mode: RevisionModeEnum,
  concept_count: z.number().int().min(0),
  canonical_count: z.number().int().min(0),
  variant_count: z.number().int().min(0),
  high_yield_share: z.number().min(0).max(1),
  target_minutes: z.number().int().min(0),
  readiness_delta: z.number().nullable().optional(),
  completion_share: z.number().min(0).max(1).nullable().optional(),
});

export const logRevisionPackGeneration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => LogInput.parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("learning_events").insert({
      user_id: context.userId,
      event_type: "pyq_revision_pack",
      payload: data as unknown as Record<string, unknown>,
    } as never);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });
