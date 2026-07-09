// Phase 4.0b — Knowledge Graph API.
//
// A read-only query layer on top of `learning_assets_unified`. Every asset
// already carries (asset_type, subject, topic, updated_at, route_to), which
// is enough to derive:
//   • related assets for any (subject|topic) pivot
//   • grouped topic view (all assets under a topic, bucketed by type)
//   • a deterministic learning path (Notes → Flashcards → Mind Map → Quiz
//     → PYQ → Mock → Revision) with per-step availability + progress.
//
// No new tables. When richer edges are needed later, swap the reads to a
// dedicated `asset_edges` table without touching call sites.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import type { UnifiedAsset } from "@/lib/learning-assets.functions";

export type AssetTypeKey =
  | "note" | "flashcards" | "mindmap" | "quiz"
  | "pyq" | "mock" | "revision_pack" | "raman_session"
  | "raman_explanation" | "formula_sheet" | "cheat_sheet"
  | "summary" | "diagram";

export type LearningPathStep = {
  key: AssetTypeKey;
  label: string;
  count: number;
  first?: UnifiedAsset;
  done: boolean;
};

export type TopicBundle = {
  topic: string | null;
  subject: string | null;
  total: number;
  buckets: Partial<Record<AssetTypeKey, UnifiedAsset[]>>;
  path: LearningPathStep[];
};

const PIVOT = z.object({
  subject: z.string().nullish(),
  topic: z.string().nullish(),
  exclude_id: z.string().uuid().nullish(),
  limit: z.number().int().min(1).max(60).default(30),
});

async function fetchAssets(
  supabase: { from: (t: string) => any },
  filter: { subject?: string | null; topic?: string | null; exclude_id?: string | null },
  limit: number,
): Promise<UnifiedAsset[]> {
  let q = supabase
    .from("learning_assets_unified")
    .select("id, asset_type, title, subject, topic, updated_at, route_to")
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (filter.topic) q = q.eq("topic", filter.topic);
  else if (filter.subject) q = q.eq("subject", filter.subject);
  if (filter.exclude_id) q = q.neq("id", filter.exclude_id);
  const { data, error } = await q;
  if (error) return [];
  return (data ?? []) as UnifiedAsset[];
}

export const getRelatedAssets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => PIVOT.parse(input))
  .handler(async ({ data, context }) => {
    const rows = await fetchAssets(context.supabase, data, data.limit);
    return { items: rows };
  });

// Ordered learning path — the same for every topic; presence per step depends
// on what assets exist. Add types here to extend the path (no client change).
const PATH: { key: AssetTypeKey; label: string }[] = [
  { key: "note",         label: "Read Notes" },
  { key: "flashcards",   label: "Review Flashcards" },
  { key: "mindmap",      label: "Study Mind Map" },
  { key: "quiz",         label: "Take Quiz" },
  { key: "pyq",          label: "Solve PYQs" },
  { key: "mock",         label: "Mini Mock" },
  { key: "revision_pack",label: "Revision" },
];

function bundle(rows: UnifiedAsset[], subject: string | null, topic: string | null): TopicBundle {
  const buckets: Partial<Record<AssetTypeKey, UnifiedAsset[]>> = {};
  for (const r of rows) {
    const k = r.asset_type as AssetTypeKey;
    (buckets[k] ??= []).push(r);
  }
  const path: LearningPathStep[] = PATH.map((step) => {
    const list = buckets[step.key] ?? [];
    return {
      key: step.key, label: step.label,
      count: list.length,
      first: list[0],
      done: false, // wired to real progress later; placeholder for now
    };
  });
  return { topic, subject, total: rows.length, buckets, path };
}

export const getTopicAssets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => PIVOT.parse(input))
  .handler(async ({ data, context }) => {
    const rows = await fetchAssets(context.supabase, data, data.limit);
    return bundle(rows, data.subject ?? null, data.topic ?? null);
  });

const SEARCH = z.object({ q: z.string().default(""), limit: z.number().int().min(1).max(80).default(40) });

// Search + group by (subject, topic). Falls back to a single "All" bundle when
// rows don't carry topic metadata.
export const searchKnowledgeGraph = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SEARCH.parse(input))
  .handler(async ({ data, context }) => {
    const q = data.q.trim();
    let query = context.supabase
      .from("learning_assets_unified")
      .select("id, asset_type, title, subject, topic, updated_at, route_to")
      .order("updated_at", { ascending: false })
      .limit(data.limit);
    if (q) {
      const like = `%${q.replace(/[%_]/g, "\\$&")}%`;
      query = query.or(`title.ilike.${like},subject.ilike.${like},topic.ilike.${like}`);
    }
    const { data: rows, error } = await query;
    if (error) return { bundles: [] as TopicBundle[] };
    const grouped = new Map<string, UnifiedAsset[]>();
    for (const r of (rows ?? []) as UnifiedAsset[]) {
      const key = `${r.subject ?? ""}::${r.topic ?? ""}`;
      (grouped.get(key) ?? grouped.set(key, []).get(key)!).push(r);
    }
    const bundles: TopicBundle[] = [];
    for (const [key, items] of grouped) {
      const [subject, topic] = key.split("::");
      bundles.push(bundle(items, subject || null, topic || null));
    }
    bundles.sort((a, b) => b.total - a.total);
    return { bundles };
  });

// ============================================================
// Raman Knowledge Graph Engine v1.0 — canonical schema surface
// Additive; existing readers above are untouched.
// ============================================================

import { KnowledgeGraphRequestSchema } from "@/lib/schema/knowledge-graph";

export const runKnowledgeGraph = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => KnowledgeGraphRequestSchema.parse(input))
  .handler(async ({ data }) => {
    const { applyKnowledgeGraphRequest } = await import("./knowledge-graph.server");
    return applyKnowledgeGraphRequest(data);
  });

export const getKnowledgeGraphStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { getGraphStatistics } = await import("./knowledge-graph.server");
    return getGraphStatistics();
  });
