// Phase 6.1 — Content Operations Studio.
// Composition-first: reads the Learning Assets Registry + concepts/exams
// tables. No new schema. Admin-only via has_role('admin').

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

type Ctx = {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  userId: string;
};

async function assertAdmin(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("has_role", {
    _user_id: ctx.userId,
    _role: "admin",
  });
  if (!data) throw new Error("Forbidden");
}

export type ContentHealth = {
  totals: Record<string, number>; // asset_type → count
  concepts_total: number;
  covered_concepts: number;
  coverage_pct: number;
  missing_by_type: { type: string; count: number; sample: string[] }[];
  recently_updated: {
    id: string;
    title: string;
    asset_type: string;
    updated_at: string;
    topic: string | null;
  }[];
};

const TRACKED_TYPES = [
  "note",
  "flashcards",
  "quiz",
  "mindmap",
  "pyq",
  "mock",
  "revision_pack",
  "raman_explanation",
] as const;

export const getContentHealth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ContentHealth> => {
    const ctx = context as Ctx;
    await assertAdmin(ctx);
    const { supabase } = ctx;

    // 1. Totals per asset type from the unified view.
    const totals: Record<string, number> = {};
    await Promise.all(
      TRACKED_TYPES.map(async (t) => {
        const { count } = await supabase
          .from("learning_assets_unified" as never)
          .select("id", { count: "exact", head: true })
          .eq("asset_type", t);
        totals[t] = count ?? 0;
      }),
    );

    // 2. Concept coverage. Compare distinct topics in registry vs concepts.
    const { count: concepts_total = 0 } = await supabase
      .from("concepts")
      .select("id", { count: "exact", head: true });

    const { data: assetTopics } = await supabase
      .from("learning_assets_unified" as never)
      .select("topic")
      .not("topic", "is", null)
      .limit(5000);
    const covered = new Set(
      (assetTopics ?? [])
        .map((r: { topic: string | null }) => (r.topic ?? "").toLowerCase().trim())
        .filter(Boolean),
    );

    // 3. Missing content per type: concept titles absent from any asset of that type.
    const { data: allConcepts } = await supabase
      .from("concepts")
      .select("title")
      .limit(5000);
    const conceptTitles = (allConcepts ?? []).map(
      (c: { title: string }) => c.title,
    );

    const missing_by_type = await Promise.all(
      TRACKED_TYPES.map(async (t) => {
        const { data } = await supabase
          .from("learning_assets_unified" as never)
          .select("topic")
          .eq("asset_type", t)
          .not("topic", "is", null)
          .limit(5000);
        const have = new Set(
          (data ?? [])
            .map((r: { topic: string | null }) => (r.topic ?? "").toLowerCase().trim())
            .filter(Boolean),
        );
        const missing = conceptTitles.filter(
          (title) => !have.has(title.toLowerCase().trim()),
        );
        return { type: t, count: missing.length, sample: missing.slice(0, 6) };
      }),
    );

    // 4. Recently updated.
    const { data: recent } = await supabase
      .from("learning_assets_unified" as never)
      .select("id, title, asset_type, updated_at, topic")
      .order("updated_at", { ascending: false })
      .limit(10);

    return {
      totals,
      concepts_total: concepts_total ?? 0,
      covered_concepts: covered.size,
      coverage_pct:
        concepts_total && concepts_total > 0
          ? Math.round((covered.size / concepts_total) * 1000) / 10
          : 0,
      missing_by_type,
      recently_updated: (recent ?? []) as ContentHealth["recently_updated"],
    };
  });

const ListInput = z.object({
  q: z.string().default(""),
  types: z.array(z.string()).optional(),
  subject: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
  sort: z.enum(["updated_at", "title"]).default("updated_at"),
});

export type ContentAsset = {
  id: string;
  asset_type: string;
  title: string;
  subject: string | null;
  topic: string | null;
  updated_at: string;
  route_to: string | null;
};

export const listContentAssets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ListInput.parse(input))
  .handler(async ({ data, context }) => {
    const ctx = context as Ctx;
    await assertAdmin(ctx);
    const { supabase } = ctx;

    let query = supabase
      .from("learning_assets_unified" as never)
      .select("id, asset_type, title, subject, topic, updated_at, route_to", {
        count: "exact",
      })
      .order(data.sort, { ascending: false })
      .range(data.offset, data.offset + data.limit - 1);

    if (data.types?.length) query = query.in("asset_type", data.types);
    if (data.subject) query = query.eq("subject", data.subject);
    if (data.q.trim()) {
      const like = `%${data.q.replace(/[%_]/g, "\\$&")}%`;
      query = query.or(
        `title.ilike.${like},subject.ilike.${like},topic.ilike.${like}`,
      );
    }

    const { data: rows, count, error } = await query;
    if (error) throw new Error(error.message);
    return {
      items: (rows ?? []) as ContentAsset[],
      total: count ?? 0,
    };
  });
