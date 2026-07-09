import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export type BlueprintStatus = "draft" | "validated" | "generated" | "archived";

export interface Blueprint {
  id: string;
  user_id: string;
  exam_id: string;
  name: string;
  goal: string | null;
  status: BlueprintStatus;
  version: number;
  generation_seed: number | null;
  ai_confidence: number | null;
  validation_score: number | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  raman_insights: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  metadata: Record<string, any>;
  parent_blueprint_id: string | null;
  generated_mock_id: string | null;
  created_at: string;
  updated_at: string;
}

const UpsertInput = z.object({
  id: z.string().uuid().optional(),
  exam_id: z.string().min(1),
  name: z.string().min(1).max(200).default("Untitled Blueprint"),
  goal: z.string().nullish(),
  status: z.enum(["draft", "validated", "generated", "archived"]).optional(),
  schema: z.record(z.string(), z.unknown()).default({}),
  metadata: z.record(z.string(), z.unknown()).default({}),
  raman_insights: z.array(z.unknown()).default([]),
  validation_score: z.number().min(0).max(100).nullish(),
  ai_confidence: z.number().min(0).max(100).nullish(),
  generation_seed: z.number().nullish(),
  bump_version: z.boolean().default(false),
  change_summary: z.string().max(300).optional(),
});

export const listBlueprints = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { exam_id?: string; status?: BlueprintStatus } | undefined) => input ?? {})
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("mock_blueprints")
      .select("*")
      .order("updated_at", { ascending: false });
    if (data.exam_id) q = q.eq("exam_id", data.exam_id);
    if (data.status) q = q.eq("status", data.status);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return (rows ?? []) as Blueprint[];
  });

export const getBlueprint = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("mock_blueprints")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return row as Blueprint | null;
  });

export const upsertBlueprint = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => UpsertInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { id, bump_version, change_summary, ...payload } = data;

    if (!id) {
      const insertPayload = {
        ...payload,
        user_id: userId,
        metadata: { ...(payload.metadata ?? {}), change_summary: change_summary ?? "Created" },
      };
      const { data: row, error } = await (supabase as any)
        .from("mock_blueprints")
        .insert(insertPayload)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      // Seed v1 snapshot
      await (supabase as any).from("mock_blueprint_versions").insert({
        blueprint_id: row.id,
        user_id: userId,
        version: row.version,
        status: row.status,
        schema: row.schema,
        metadata: row.metadata,
        raman_insights: row.raman_insights,
        validation_score: row.validation_score,
        ai_confidence: row.ai_confidence,
        change_summary: change_summary ?? "Created",
      });
      return row as Blueprint;
    }

    const patch: Record<string, any> = {
      ...payload,
      metadata: { ...(payload.metadata ?? {}), change_summary: change_summary ?? "Autosaved" },
    };
    if (bump_version) {
      const { data: cur } = await supabase
        .from("mock_blueprints")
        .select("version")
        .eq("id", id)
        .single();
      patch.version = (cur?.version ?? 1) + 1;
    }
    const { data: row, error } = await (supabase as any)
      .from("mock_blueprints")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row as Blueprint;
  });

export const deleteBlueprint = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("mock_blueprints")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const duplicateBlueprint = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: src, error: e1 } = await supabase
      .from("mock_blueprints")
      .select("*")
      .eq("id", data.id)
      .single();
    if (e1 || !src) throw new Error(e1?.message ?? "Blueprint not found");
    const { data: row, error } = await supabase
      .from("mock_blueprints")
      .insert({
        user_id: userId,
        exam_id: src.exam_id,
        name: `${src.name} (copy)`,
        goal: src.goal,
        status: "draft",
        schema: src.schema,
        metadata: { ...((src.metadata ?? {}) as Record<string, any>), duplicated_from: src.id, change_summary: "Duplicated" },
        raman_insights: src.raman_insights,
        parent_blueprint_id: src.id,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row as Blueprint;
  });

export const listBlueprintVersions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { blueprint_id: string }) =>
    z.object({ blueprint_id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("mock_blueprint_versions")
      .select("*")
      .eq("blueprint_id", data.blueprint_id)
      .order("version", { ascending: false });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const rollbackBlueprint = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { blueprint_id: string; version: number }) =>
    z.object({ blueprint_id: z.string().uuid(), version: z.number().int().positive() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: snap, error: e1 } = await supabase
      .from("mock_blueprint_versions")
      .select("*")
      .eq("blueprint_id", data.blueprint_id)
      .eq("version", data.version)
      .single();
    if (e1 || !snap) throw new Error(e1?.message ?? "Version not found");

    const { data: cur } = await supabase
      .from("mock_blueprints")
      .select("version")
      .eq("id", data.blueprint_id)
      .single();

    const { data: row, error } = await supabase
      .from("mock_blueprints")
      .update({
        version: (cur?.version ?? snap.version) + 1,
        status: snap.status,
        schema: snap.schema,
        raman_insights: snap.raman_insights,
        validation_score: snap.validation_score,
        ai_confidence: snap.ai_confidence,
        metadata: { ...((snap.metadata ?? {}) as Record<string, any>), change_summary: `Rolled back to v${data.version}` },
      })
      .eq("id", data.blueprint_id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row as Blueprint;
  });
