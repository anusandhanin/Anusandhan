// Phase 4.0a — Content Intelligence: unified asset registry + search.
//
// `learning_assets` is the write-side registry for any new AI-generated
// content. `learning_assets_unified` is a read-side view that unions the
// registry with existing content tables (notes, flashcards, quizzes, Raman
// sessions) so a single search API covers the whole platform.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export type AssetType =
  | "note" | "flashcards" | "quiz" | "mindmap" | "mock"
  | "pyq" | "raman_session" | "raman_explanation"
  | "formula_sheet" | "cheat_sheet" | "summary"
  | "diagram" | "revision_pack";

export type UnifiedAsset = {
  id: string;
  asset_type: AssetType | string;
  title: string;
  subject: string | null;
  topic: string | null;
  updated_at: string;
  route_to: string;
};

const SearchInput = z.object({
  q: z.string().default(""),
  types: z.array(z.string()).optional(),
  limit: z.number().int().min(1).max(50).default(20),
});

export const searchLearningAssets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SearchInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const q = data.q.trim();

    let query = supabase
      .from("learning_assets_unified" as never)
      .select("id, asset_type, title, subject, topic, updated_at, route_to")
      .order("updated_at", { ascending: false })
      .limit(data.limit);

    if (data.types?.length) query = query.in("asset_type", data.types);

    if (q) {
      const like = `%${q.replace(/[%_]/g, "\\$&")}%`;
      query = query.or(
        `title.ilike.${like},subject.ilike.${like},topic.ilike.${like}`,
      );
    }

    const { data: rows, error } = await query;
    if (error) return { items: [] as UnifiedAsset[], error: error.message };
    return { items: (rows ?? []) as UnifiedAsset[] };
  });

const RegisterInput = z.object({
  asset_type: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().optional(),
  exam: z.string().nullish(),
  subject: z.string().nullish(),
  chapter: z.string().nullish(),
  topic: z.string().nullish(),
  difficulty: z.string().nullish(),
  language: z.string().nullish(),
  tags: z.array(z.string()).optional(),
  source: z.enum(["ai", "user", "official"]).default("ai"),
  route_to: z.string().nullish(),
  linked_asset_ids: z.array(z.string().uuid()).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const registerLearningAsset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => RegisterInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("learning_assets")
      .insert({ ...data, metadata: (data.metadata ?? {}) as never, user_id: userId })
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { id: row?.id ?? null };
  });

const BumpInput = z.object({ asset_id: z.string().uuid() });

export const bumpAssetUsage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => BumpInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // Simple client-side read-then-write; RLS restricts to owner.
    const { data: row } = await supabase
      .from("learning_assets")
      .select("usage_count")
      .eq("id", data.asset_id)
      .eq("user_id", userId)
      .maybeSingle();
    const next = (row?.usage_count ?? 0) + 1;
    await supabase
      .from("learning_assets")
      .update({ usage_count: next })
      .eq("id", data.asset_id)
      .eq("user_id", userId);
    return { usage_count: next };
  });
