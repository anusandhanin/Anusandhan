// Exam Context Provider — the single canonical entry point every AI
// consumer (Raman, Planner, Mock Studio, Quiz Studio, Document Reader,
// Revision Engine, Flashcards, Mind Maps, Search, Analytics, Daily
// Challenge, Recommendations) must use to read Exam Intelligence.
//
// Wraps `exam_intelligence` (latest version) with:
//   • request-scoped caching (same examId → one DB read per request)
//   • normalized slice accessors (analytics, roadmaps, KG, etc.)
//   • lazy loading for heavy sections (books, resources, knowledge_graph)
//
// Do NOT query exam_intelligence / exam hierarchy tables directly from
// consumers. Always go through getExamContext().

import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { z } from "zod";

function publicClient() {
  return createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } },
  );
}

// Request-scoped cache. Server functions run in a single Worker invocation,
// so a module-level Map effectively behaves per-request (Workers isolate
// per request; the map is empty on next invocation).
const CTX_CACHE = new Map<string, Promise<NormalizedExamContext>>();
const KG_CACHE = new Map<string, Promise<KGEdge[]>>();

export interface NormalizedExamContext {
  examId: string;
  version: number | null;
  status: string | null;
  confidence: number | null;
  basic: Record<string, unknown>;
  eligibility: Record<string, unknown>;
  selectionProcess: Record<string, unknown>;
  pattern: Record<string, unknown>;
  syllabus: Record<string, unknown>;
  topicMetadata: Record<string, unknown>;
  pyq: Record<string, unknown>;
  analytics: {
    mustDo: string[];
    lowEffortHighReturn: string[];
    highRiskTopics: string[];
    coverage?: number;
    [k: string]: unknown;
  };
  recommendations: {
    studyOrder: string[];
    [k: string]: unknown;
  };
  roadmaps: Record<string, unknown>;
  // Heavy sections — populated only when requested.
  books?: Record<string, unknown>;
  resources?: Record<string, unknown>;
  currentAffairs?: Record<string, unknown>;
  knowledgeGraph?: KGEdge[];
}

export interface KGEdge {
  id: string;
  exam_id: string;
  source_node_id: string;
  target_node_id: string;
  relation_type: string;
  confidence: number | null;
  metadata: Record<string, unknown> | null;
}

function normalize(row: any, examId: string): NormalizedExamContext {
  const analytics = (row?.analytics ?? {}) as any;
  const recs = (row?.ai_recommendations ?? {}) as any;
  return {
    examId,
    version: row?.version ?? null,
    status: row?.status ?? null,
    confidence: row?.confidence_score ?? null,
    basic: row?.basic_details ?? {},
    eligibility: row?.eligibility ?? {},
    selectionProcess: row?.selection_process ?? {},
    pattern: row?.exam_pattern ?? {},
    syllabus: row?.syllabus_graph ?? {},
    topicMetadata: row?.topic_metadata ?? {},
    pyq: row?.pyq_intelligence ?? {},
    analytics: {
      mustDo: analytics.mustDo ?? analytics.must_do ?? [],
      lowEffortHighReturn:
        analytics.lowEffortHighReturn ?? analytics.low_effort_high_return ?? [],
      highRiskTopics: analytics.highRiskTopics ?? analytics.high_risk_topics ?? [],
      coverage: analytics.coverage,
      ...analytics,
    },
    recommendations: {
      studyOrder: recs.studyOrder ?? recs.study_order ?? [],
      ...recs,
    },
    roadmaps: row?.roadmaps ?? {},
  };
}

async function loadContext(examId: string): Promise<NormalizedExamContext> {
  const sb = publicClient();
  // Exclude heavy sections here; they are lazy-loaded.
  const { data, error } = await sb
    .from("exam_intelligence")
    .select(
      "version,status,confidence_score,basic_details,eligibility,selection_process,exam_pattern,syllabus_graph,topic_metadata,pyq_intelligence,analytics,ai_recommendations,roadmaps",
    )
    .eq("exam_id", examId)
    .eq("is_latest", true)
    .maybeSingle();
  if (error) throw error;
  return normalize(data, examId);
}

async function loadHeavy(
  examId: string,
  fields: Array<"books" | "resources" | "current_affairs">,
): Promise<Record<string, unknown>> {
  if (!fields.length) return {};
  const sb = publicClient();
  const { data, error } = await sb
    .from("exam_intelligence")
    .select(fields.join(","))
    .eq("exam_id", examId)
    .eq("is_latest", true)
    .maybeSingle();
  if (error) throw error;
  return (data ?? {}) as Record<string, unknown>;
}

async function loadKnowledgeGraph(
  examId: string,
  relations?: string[],
): Promise<KGEdge[]> {
  const key = `${examId}::${(relations ?? []).sort().join(",")}`;
  if (KG_CACHE.has(key)) return KG_CACHE.get(key)!;
  const p = (async () => {
    const sb = publicClient();
    let q = sb.from("exam_knowledge_graph").select("*").eq("exam_id", examId);
    if (relations?.length) q = q.in("relation_type", relations);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []) as unknown as KGEdge[];
  })();
  KG_CACHE.set(key, p);
  return p;
}

// ------------- Public API -------------

const CtxInput = z.object({
  examId: z.string().uuid(),
  include: z
    .array(z.enum(["books", "resources", "current_affairs", "knowledge_graph"]))
    .optional()
    .default([]),
  relations: z.array(z.string()).optional(),
});

/**
 * Canonical shared context for AI consumers.
 * Always call this instead of touching exam_intelligence directly.
 */
export const getExamContext = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) => CtxInput.parse(i))
  .handler(async ({ data }): Promise<NormalizedExamContext> => {
    if (!CTX_CACHE.has(data.examId)) {
      CTX_CACHE.set(data.examId, loadContext(data.examId));
    }
    const base = await CTX_CACHE.get(data.examId)!;
    const wantsHeavy = data.include.filter((k) => k !== "knowledge_graph") as Array<
      "books" | "resources" | "current_affairs"
    >;
    const heavy = wantsHeavy.length ? await loadHeavy(data.examId, wantsHeavy) : {};
    const kg = data.include.includes("knowledge_graph")
      ? await loadKnowledgeGraph(data.examId, data.relations)
      : undefined;
    return {
      ...base,
      ...(wantsHeavy.includes("books") ? { books: (heavy as any).books ?? {} } : {}),
      ...(wantsHeavy.includes("resources")
        ? { resources: (heavy as any).resources ?? {} }
        : {}),
      ...(wantsHeavy.includes("current_affairs")
        ? { currentAffairs: (heavy as any).current_affairs ?? {} }
        : {}),
      ...(kg ? { knowledgeGraph: kg } : {}),
    };
  });

/** Lazy KG fetch for consumers that need only the graph. */
export const getExamKnowledgeGraph = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) =>
    z
      .object({ examId: z.string().uuid(), relations: z.array(z.string()).optional() })
      .parse(i),
  )
  .handler(async ({ data }) => loadKnowledgeGraph(data.examId, data.relations));

// -------- Server-only helpers (import directly from other .functions.ts) --------

/**
 * Direct helper for other server functions to avoid the RPC round-trip
 * when composing pipelines within the same request.
 */
export async function loadExamContext(
  examId: string,
  include: Array<"books" | "resources" | "current_affairs" | "knowledge_graph"> = [],
  relations?: string[],
): Promise<NormalizedExamContext> {
  if (!CTX_CACHE.has(examId)) CTX_CACHE.set(examId, loadContext(examId));
  const base = await CTX_CACHE.get(examId)!;
  const wantsHeavy = include.filter((k) => k !== "knowledge_graph") as Array<
    "books" | "resources" | "current_affairs"
  >;
  const heavy = wantsHeavy.length ? await loadHeavy(examId, wantsHeavy) : {};
  const kg = include.includes("knowledge_graph")
    ? await loadKnowledgeGraph(examId, relations)
    : undefined;
  return {
    ...base,
    ...(wantsHeavy.includes("books") ? { books: (heavy as any).books ?? {} } : {}),
    ...(wantsHeavy.includes("resources")
      ? { resources: (heavy as any).resources ?? {} }
      : {}),
    ...(wantsHeavy.includes("current_affairs")
      ? { currentAffairs: (heavy as any).current_affairs ?? {} }
      : {}),
    ...(kg ? { knowledgeGraph: kg } : {}),
  };
}

/** Pick the closest official roadmap for a target duration in days. */
export function pickRoadmap(
  ctx: NormalizedExamContext,
  targetDays: number,
): { days: number; plan: unknown } | null {
  const buckets = [30, 60, 90, 180, 365];
  const available = buckets.filter((d) => (ctx.roadmaps as any)?.[`${d}_day`]);
  if (!available.length) return null;
  const closest = available.reduce((best, d) =>
    Math.abs(d - targetDays) < Math.abs(best - targetDays) ? d : best,
  );
  return { days: closest, plan: (ctx.roadmaps as any)[`${closest}_day`] };
}
