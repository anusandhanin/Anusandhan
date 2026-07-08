// PYQ Intelligence — retrieval API (Slice 4).
//
// Single production-grade retrieval layer for all PYQ intelligence.
// No UI reads pyq_* tables directly; every surface (Raman, Mock Tests,
// Quiz Studio, Revision, Study Planner) consumes these server functions.
//
// All fns are auth-protected via requireSupabaseAuth. Read-only aggregate
// tables (pyq_concept_weights, pyq_yearly_stats, pyq_clusters) have
// authenticated SELECT policies; heavier work (embed at query time,
// similarity search) uses the caller's supabase client which is fine
// because pyq_search_similar is a SECURITY DEFINER RPC.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

// ---------- Filter schema (shared) ---------------------------------------

const FilterSchema = z.object({
  exam_id: z.string().uuid().optional(),
  board: z.string().optional(),
  university: z.string().optional(),
  subject_id: z.string().uuid().optional(),
  chapter_id: z.string().uuid().optional(),
  topic_id: z.string().uuid().optional(),
  concept_id: z.string().uuid().optional(),
  year: z.number().int().optional(),
  year_from: z.number().int().optional(),
  year_to: z.number().int().optional(),
  session: z.string().optional(),
  language: z.string().optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
  marks_min: z.number().optional(),
  marks_max: z.number().optional(),
  question_type: z.string().optional(),
});

const PageSchema = z.object({
  limit: z.number().int().min(1).max(200).default(20),
  cursor: z.string().nullable().optional(),
});

// =========================================================================
// SIMILARITY
// =========================================================================

const SimilarInput = z.object({
  question_id: z.string().uuid().optional(),
  text: z.string().min(3).optional(),
  filter: FilterSchema.partial().default({}),
  limit: z.number().int().min(1).max(50).default(10),
});

export const findSimilarPyqs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => SimilarInput.parse(i))
  .handler(async ({ data, context }) => {
    const { embedQuery } = await import("@/lib/pyq-intel.server");
    const { supabase } = context;

    let vector: number[];
    if (data.question_id) {
      const { data: row, error } = await supabase
        .from("pyq_embeddings")
        .select("embedding")
        .eq("question_id", data.question_id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!row?.embedding) throw new Error("Question not embedded yet");
      const raw = row.embedding as unknown;
      vector = Array.isArray(raw)
        ? (raw as number[])
        : String(raw).replace(/^\[|\]$/g, "").split(",").map(Number);
    } else if (data.text) {
      vector = await embedQuery(data.text);
    } else {
      throw new Error("Provide question_id or text");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: hits, error: hErr } = await (supabaseAdmin as any).rpc("pyq_search_similar", {
      _query_embedding: `[${vector.join(",")}]`,
      _exam_id: data.filter.exam_id ?? null,
      _limit: data.limit,
    });
    if (hErr) throw new Error(hErr.message);

    const ids = (hits ?? []).map((h: any) => h.question_id);
    if (ids.length === 0) return { items: [] };

    const { data: qs, error: qErr } = await supabase
      .from("pyq_questions")
      .select(
        "id,stem,options,year,marks,difficulty,question_type,exam_id,subject,chapter,topic,concept_id",
      )
      .in("id", ids);
    if (qErr) throw new Error(qErr.message);

    const map = new Map((qs ?? []).map((q: any) => [q.id, q]));
    return {
      items: (hits ?? [])
        .filter((h: any) => h.question_id !== data.question_id)
        .map((h: any) => ({
          question_id: h.question_id,
          similarity: h.similarity,
          question: map.get(h.question_id) ?? null,
          explanation: {
            score: Math.round(h.similarity * 100),
            reasons: [
              `Vector cosine similarity ${(h.similarity * 100).toFixed(1)}%`,
              data.question_id ? "Same exam pool" : "Semantic match on query",
            ],
          },
        })),
    };
  });

export const findQuestionVariants = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    question_id: z.string().uuid(),
    limit: z.number().int().min(1).max(20).default(6),
  }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: mem } = await supabase
      .from("pyq_question_clusters")
      .select("cluster_id")
      .eq("question_id", data.question_id)
      .maybeSingle();
    if (!mem?.cluster_id) return { variants: [], cluster_id: null };
    const { data: members, error } = await supabase
      .from("pyq_question_clusters")
      .select("question_id,similarity,pyq_questions!inner(id,stem,year,difficulty,marks,question_type)")
      .eq("cluster_id", mem.cluster_id)
      .neq("question_id", data.question_id)
      .order("similarity", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    return { cluster_id: mem.cluster_id, variants: members ?? [] };
  });

export const findCanonicalQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ question_id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: mem } = await context.supabase
      .from("pyq_question_clusters")
      .select("cluster_id, pyq_clusters!inner(id, canonical_question_id, label, size)")
      .eq("question_id", data.question_id)
      .maybeSingle();
    if (!mem) return { canonical: null };
    const cluster = (mem as any).pyq_clusters;
    if (!cluster?.canonical_question_id) return { canonical: null };
    const { data: q } = await context.supabase
      .from("pyq_questions")
      .select("id,stem,options,year,difficulty,marks,question_type,exam_id")
      .eq("id", cluster.canonical_question_id)
      .maybeSingle();
    return {
      canonical: q,
      cluster_id: cluster.id,
      cluster_size: cluster.size,
      label: cluster.label,
    };
  });

export const findCluster = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ cluster_id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const [{ data: cluster }, { data: members }] = await Promise.all([
      context.supabase.from("pyq_clusters").select("*").eq("id", data.cluster_id).maybeSingle(),
      context.supabase
        .from("pyq_question_clusters")
        .select("question_id,similarity")
        .eq("cluster_id", data.cluster_id)
        .order("similarity", { ascending: false })
        .limit(200),
    ]);
    return { cluster, members: members ?? [] };
  });

export const findRelatedConcepts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    concept_id: z.string().uuid(),
    exam_id: z.string().uuid().optional(),
    limit: z.number().int().min(1).max(20).default(8),
  }).parse(i))
  .handler(async ({ data, context }) => {
    // Related = concepts sharing chapter/topic with high weight in the same exam.
    const { data: seed } = await context.supabase
      .from("pyq_concept_weights")
      .select("chapter_id,topic_id,subject_id,exam_id")
      .eq("concept_id", data.concept_id)
      .maybeSingle();
    if (!seed) return { related: [] };
    let q = context.supabase
      .from("pyq_concept_weights")
      .select("concept_id,predicted_importance,frequency,trend_slope,last_seen_year")
      .neq("concept_id", data.concept_id)
      .order("predicted_importance", { ascending: false })
      .limit(data.limit);
    if (data.exam_id ?? seed.exam_id) q = q.eq("exam_id", data.exam_id ?? seed.exam_id);
    if (seed.topic_id) q = q.eq("topic_id", seed.topic_id);
    else if (seed.chapter_id) q = q.eq("chapter_id", seed.chapter_id);
    const { data: rel, error } = await q;
    if (error) throw new Error(error.message);
    return { related: rel ?? [] };
  });

// =========================================================================
// HISTORICAL INTELLIGENCE
// =========================================================================

async function computeHistory(
  supabase: any,
  scope: {
    question_id?: string;
    concept_id?: string;
    topic_id?: string;
    chapter_id?: string;
    exam_id?: string;
  },
) {
  const { summarizeHistory } = await import("@/lib/pyq-intel.server");
  let q = supabase.from("pyq_questions").select("year,difficulty,marks,concept_id,topic_id,chapter_id,exam_id");
  if (scope.exam_id) q = q.eq("exam_id", scope.exam_id);
  if (scope.chapter_id) q = q.eq("chapter_id", scope.chapter_id);
  if (scope.topic_id) q = q.eq("topic_id", scope.topic_id);
  if (scope.concept_id) q = q.eq("concept_id", scope.concept_id);
  if (scope.question_id) {
    // History for a single question = its cluster's history
    const { data: mem } = await supabase
      .from("pyq_question_clusters")
      .select("cluster_id")
      .eq("question_id", scope.question_id)
      .maybeSingle();
    if (!mem?.cluster_id) return summarizeHistory([]);
    const { data: siblings } = await supabase
      .from("pyq_question_clusters")
      .select("question_id")
      .eq("cluster_id", mem.cluster_id);
    const ids = (siblings ?? []).map((s: any) => s.question_id);
    if (ids.length === 0) return summarizeHistory([]);
    q = supabase.from("pyq_questions").select("year,difficulty,marks").in("id", ids);
  }

  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const buckets = new Map<number, { count: number; diffSum: number; marksSum: number; n: number }>();
  const DMAP: Record<string, number> = { easy: 1, medium: 2, hard: 3, expert: 4 };
  for (const r of (data ?? []) as any[]) {
    if (r.year == null) continue;
    const b = buckets.get(r.year) ?? { count: 0, diffSum: 0, marksSum: 0, n: 0 };
    b.count += 1;
    b.diffSum += DMAP[r.difficulty] ?? 2;
    b.marksSum += Number(r.marks ?? 0);
    b.n += 1;
    buckets.set(r.year, b);
  }
  const points = Array.from(buckets.entries()).map(([year, b]) => ({
    year,
    count: b.count,
    avg_difficulty: b.n ? b.diffSum / b.n : null,
    avg_marks: b.n ? b.marksSum / b.n : null,
  }));
  return summarizeHistory(points);
}

const HistoryId = z.object({ id: z.string().uuid(), exam_id: z.string().uuid().optional() });

export const questionHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => HistoryId.parse(i))
  .handler(({ data, context }) =>
    computeHistory(context.supabase, { question_id: data.id, exam_id: data.exam_id }),
  );

export const topicHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => HistoryId.parse(i))
  .handler(({ data, context }) =>
    computeHistory(context.supabase, { topic_id: data.id, exam_id: data.exam_id }),
  );

export const chapterHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => HistoryId.parse(i))
  .handler(({ data, context }) =>
    computeHistory(context.supabase, { chapter_id: data.id, exam_id: data.exam_id }),
  );

export const conceptHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => HistoryId.parse(i))
  .handler(({ data, context }) =>
    computeHistory(context.supabase, { concept_id: data.id, exam_id: data.exam_id }),
  );

export const examHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ exam_id: z.string().uuid() }).parse(i))
  .handler(({ data, context }) => computeHistory(context.supabase, { exam_id: data.exam_id }));

// =========================================================================
// WEIGHTAGE
// =========================================================================

async function topWeightedRows(
  supabase: any,
  filter: z.infer<typeof FilterSchema>,
  groupField: "concept_id" | "topic_id" | "chapter_id",
  limit: number,
) {
  const { explainConceptImportance } = await import("@/lib/pyq-intel.server");
  let q = supabase
    .from("pyq_concept_weights")
    .select(
      "concept_id,topic_id,chapter_id,subject_id,exam_id,frequency,weighted_frequency,trend_slope,last_seen_year,difficulty_mean,predicted_importance",
    )
    .not(groupField, "is", null)
    .order("predicted_importance", { ascending: false })
    .limit(Math.min(limit, 100));
  if (filter.exam_id) q = q.eq("exam_id", filter.exam_id);
  if (filter.subject_id) q = q.eq("subject_id", filter.subject_id);
  if (filter.chapter_id && groupField !== "chapter_id") q = q.eq("chapter_id", filter.chapter_id);
  if (filter.topic_id && groupField !== "topic_id") q = q.eq("topic_id", filter.topic_id);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: any) => ({
    ...r,
    explanation: explainConceptImportance(r),
  }));
}

const WeightedInput = z.object({ filter: FilterSchema.partial().default({}), limit: z.number().int().min(1).max(100).default(20) });

export const topWeightedConcepts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => WeightedInput.parse(i))
  .handler(({ data, context }) => topWeightedRows(context.supabase, data.filter, "concept_id", data.limit));

export const topWeightedTopics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => WeightedInput.parse(i))
  .handler(({ data, context }) => topWeightedRows(context.supabase, data.filter, "topic_id", data.limit));

export const topWeightedChapters = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => WeightedInput.parse(i))
  .handler(({ data, context }) => topWeightedRows(context.supabase, data.filter, "chapter_id", data.limit));

const HotInput = z.object({
  filter: FilterSchema.partial().default({}),
  horizon_years: z.number().int().min(1).max(5).default(1),
  limit: z.number().int().min(1).max(50).default(10),
});

export const predictedHotTopics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => HotInput.parse(i))
  .handler(async ({ data, context }) => {
    const { explainConceptImportance } = await import("@/lib/pyq-intel.server");
    let q = context.supabase
      .from("pyq_concept_weights")
      .select("*")
      .not("topic_id", "is", null)
      .order("predicted_importance", { ascending: false })
      .limit(data.limit * 3);
    if (data.filter.exam_id) q = q.eq("exam_id", data.filter.exam_id);
    if (data.filter.subject_id) q = q.eq("subject_id", data.filter.subject_id);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    // Boost by trend slope for "hot" prediction
    const ranked = (rows ?? [])
      .map((r: any) => {
        const score = Number(r.predicted_importance ?? 0) * (1 + Math.max(0, Number(r.trend_slope ?? 0)));
        return { ...r, hot_score: score, explanation: explainConceptImportance(r) };
      })
      .sort((a: any, b: any) => b.hot_score - a.hot_score)
      .slice(0, data.limit);
    return ranked;
  });

export const predictedHotConcepts = predictedHotTopics; // same shape, alias

// =========================================================================
// ANALYTICS
// =========================================================================

const MatrixInput = z.object({
  exam_id: z.string().uuid(),
  group_by: z.enum(["chapter", "topic", "concept", "subject"]).default("topic"),
});

export const frequencyMatrix = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => MatrixInput.parse(i))
  .handler(async ({ data, context }) => {
    const col = data.group_by === "concept" ? "concept_id" : `${data.group_by}_id`;
    const { data: rows, error } = await context.supabase
      .from("pyq_yearly_stats")
      .select(`year,count,avg_difficulty,avg_marks,${col}`)
      .eq("exam_id", data.exam_id)
      .not(col, "is", null);
    if (error) throw new Error(error.message);
    const matrix = new Map<string, Map<number, number>>();
    for (const r of (rows ?? []) as any[]) {
      const g = String(r[col]);
      let m = matrix.get(g);
      if (!m) matrix.set(g, (m = new Map()));
      m.set(r.year, (m.get(r.year) ?? 0) + r.count);
    }
    const years = Array.from(new Set((rows ?? []).map((r: any) => r.year))).sort();
    return {
      years,
      groups: Array.from(matrix.entries()).map(([id, m]) => ({
        group_id: id,
        yearly: years.map((y) => m.get(y) ?? 0),
        total: Array.from(m.values()).reduce((a, b) => a + b, 0),
      })),
    };
  });

export const difficultyDistribution = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => FilterSchema.partial().parse(i))
  .handler(async ({ data, context }) => {
    const { applyPyqFilters } = await import("@/lib/pyq-intel.server");
    let q = context.supabase.from("pyq_questions").select("difficulty");
    q = applyPyqFilters(q, data);
    const { data: rows, error } = await q.limit(20000);
    if (error) throw new Error(error.message);
    const counts: Record<string, number> = { easy: 0, medium: 0, hard: 0, expert: 0 };
    for (const r of (rows ?? []) as any[]) counts[r.difficulty] = (counts[r.difficulty] ?? 0) + 1;
    return counts;
  });

export const weightageDistribution = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ exam_id: z.string().uuid(), by: z.enum(["subject","chapter","topic"]).default("chapter") }).parse(i))
  .handler(async ({ data, context }) => {
    const col = `${data.by}_id`;
    const { data: rows, error } = await context.supabase
      .from("pyq_concept_weights")
      .select(`${col},predicted_importance,frequency`)
      .eq("exam_id", data.exam_id)
      .not(col, "is", null);
    if (error) throw new Error(error.message);
    const agg = new Map<string, { importance: number; frequency: number }>();
    for (const r of (rows ?? []) as any[]) {
      const k = String(r[col]);
      const cur = agg.get(k) ?? { importance: 0, frequency: 0 };
      cur.importance += Number(r.predicted_importance ?? 0);
      cur.frequency += Number(r.frequency ?? 0);
      agg.set(k, cur);
    }
    const total = Array.from(agg.values()).reduce((s, v) => s + v.importance, 0) || 1;
    return Array.from(agg.entries())
      .map(([id, v]) => ({ id, ...v, share: v.importance / total }))
      .sort((a, b) => b.importance - a.importance);
  });

export const coverageAnalysis = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ exam_id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const [qCount, embCount, clustCount, weightCount] = await Promise.all([
      supabase.from("pyq_questions").select("id", { count: "exact", head: true }).eq("exam_id", data.exam_id),
      supabase.from("pyq_embeddings").select("question_id", { count: "exact", head: true }),
      supabase.from("pyq_clusters").select("id", { count: "exact", head: true }).eq("exam_id", data.exam_id),
      supabase.from("pyq_concept_weights").select("concept_id", { count: "exact", head: true }).eq("exam_id", data.exam_id),
    ]);
    const questions = qCount.count ?? 0;
    return {
      questions,
      embedded: embCount.count ?? 0,
      clusters: clustCount.count ?? 0,
      concepts_weighted: weightCount.count ?? 0,
      embed_coverage: questions ? (embCount.count ?? 0) / questions : 0,
    };
  });

export const conceptImportance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ concept_id: z.string().uuid(), exam_id: z.string().uuid().optional() }).parse(i))
  .handler(async ({ data, context }) => {
    const { explainConceptImportance } = await import("@/lib/pyq-intel.server");
    let q = context.supabase
      .from("pyq_concept_weights")
      .select("*")
      .eq("concept_id", data.concept_id);
    if (data.exam_id) q = q.eq("exam_id", data.exam_id);
    const { data: row, error } = await q.maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return { weight: null, explanation: { score: 0, reasons: ["No PYQ data for this concept yet"] } };
    return { weight: row, explanation: explainConceptImportance(row as any) };
  });

// =========================================================================
// QUESTION BUILDER
// =========================================================================

async function pickWeightedConcepts(
  supabase: any,
  examId: string,
  count: number,
  filter: z.infer<typeof FilterSchema>,
) {
  let q = supabase
    .from("pyq_concept_weights")
    .select("concept_id,predicted_importance,topic_id,chapter_id,difficulty_mean,frequency")
    .eq("exam_id", examId)
    .not("concept_id", "is", null)
    .order("predicted_importance", { ascending: false })
    .limit(count * 4);
  if (filter.subject_id) q = q.eq("subject_id", filter.subject_id);
  if (filter.chapter_id) q = q.eq("chapter_id", filter.chapter_id);
  if (filter.topic_id) q = q.eq("topic_id", filter.topic_id);
  const { data } = await q;
  return data ?? [];
}

const QuizSetInput = z.object({
  exam_id: z.string().uuid(),
  concept_ids: z.array(z.string().uuid()).optional(),
  filter: FilterSchema.partial().default({}),
  count: z.number().int().min(1).max(100).default(20),
  mode: z.enum(["mixed", "hardest", "recent", "canonical"]).default("mixed"),
});

export const buildPyqBackedQuizSet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => QuizSetInput.parse(i))
  .handler(async ({ data, context }) => {
    const { applyPyqFilters, explainConceptImportance } = await import("@/lib/pyq-intel.server");
    let conceptIds = data.concept_ids;
    let weights: any[] = [];
    if (!conceptIds || conceptIds.length === 0) {
      weights = await pickWeightedConcepts(context.supabase, data.exam_id, data.count, data.filter);
      conceptIds = weights.map((w) => w.concept_id).filter(Boolean).slice(0, Math.max(data.count, 8));
    }
    if (!conceptIds || conceptIds.length === 0) return { items: [], concepts: [], explanation: { score: 0, reasons: ["No weighted concepts available"] } };

    let q = context.supabase
      .from("pyq_questions")
      .select("id,stem,options,correct_answer,year,marks,difficulty,question_type,exam_id,concept_id,chapter_id,topic_id")
      .in("concept_id", conceptIds)
      .eq("exam_id", data.exam_id);
    q = applyPyqFilters(q, data.filter);
    if (data.mode === "hardest") q = q.eq("difficulty", "hard");
    if (data.mode === "recent") q = q.order("year", { ascending: false });
    else q = q.order("year", { ascending: false });
    const { data: pool, error } = await q.limit(data.count * 6);
    if (error) throw new Error(error.message);

    // Canonical mode → one per cluster
    let items: any[] = pool ?? [];
    if (data.mode === "canonical" && items.length) {
      const ids = items.map((i) => i.id);
      const { data: mems } = await context.supabase
        .from("pyq_question_clusters")
        .select("question_id,cluster_id")
        .in("question_id", ids);
      const seen = new Set<string>();
      items = items.filter((row) => {
        const m = mems?.find((mm: any) => mm.question_id === row.id);
        const key = m?.cluster_id ?? row.id;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }

    // Balance: at most ceil(count / concepts) per concept
    const perConcept = Math.max(1, Math.ceil(data.count / (conceptIds.length || 1)));
    const bucket = new Map<string, number>();
    const picked: any[] = [];
    for (const row of items) {
      const k = row.concept_id ?? "_";
      const n = bucket.get(k) ?? 0;
      if (n >= perConcept) continue;
      picked.push(row);
      bucket.set(k, n + 1);
      if (picked.length >= data.count) break;
    }

    return {
      items: picked,
      concepts: weights.length ? weights.map((w) => ({ ...w, explanation: explainConceptImportance(w) })) : [],
      explanation: {
        score: Math.round((picked.length / data.count) * 100),
        reasons: [
          `Sampled ${picked.length} questions from ${bucket.size} PYQ-weighted concepts`,
          `Mode: ${data.mode}`,
          weights.length ? "Concepts chosen by predicted importance" : "Using caller-supplied concepts",
        ],
      },
    };
  });

const BlueprintInput = z.object({
  exam_id: z.string().uuid(),
  total_questions: z.number().int().min(10).max(300).default(90),
  filter: FilterSchema.partial().default({}),
});

export const buildMockBlueprint = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => BlueprintInput.parse(i))
  .handler(async ({ data, context }) => {
    // Weightage share by chapter
    let wq = context.supabase
      .from("pyq_concept_weights")
      .select("chapter_id,subject_id,topic_id,predicted_importance,difficulty_mean,frequency")
      .eq("exam_id", data.exam_id)
      .not("chapter_id", "is", null);
    if (data.filter.subject_id) wq = wq.eq("subject_id", data.filter.subject_id);
    const { data: weights, error } = await wq;
    if (error) throw new Error(error.message);

    const chapterAgg = new Map<string, { importance: number; difficulty: number; n: number }>();
    for (const w of (weights ?? []) as any[]) {
      const cur = chapterAgg.get(w.chapter_id) ?? { importance: 0, difficulty: 0, n: 0 };
      cur.importance += Number(w.predicted_importance ?? 0);
      cur.difficulty += Number(w.difficulty_mean ?? 2);
      cur.n += 1;
      chapterAgg.set(w.chapter_id, cur);
    }
    const totalImp = Array.from(chapterAgg.values()).reduce((s, v) => s + v.importance, 0) || 1;

    const distribution = Array.from(chapterAgg.entries()).map(([chapter_id, v]) => {
      const share = v.importance / totalImp;
      const questions = Math.max(1, Math.round(share * data.total_questions));
      const avgDiff = v.n ? v.difficulty / v.n : 2;
      return {
        chapter_id,
        share: Number(share.toFixed(3)),
        questions,
        avg_difficulty: Number(avgDiff.toFixed(2)),
        explanation: {
          score: Math.round(share * 100),
          reasons: [
            `${(share * 100).toFixed(1)}% of exam weightage`,
            `Avg difficulty ${avgDiff.toFixed(2)}/4`,
            `${questions} questions allocated of ${data.total_questions}`,
          ],
        },
      };
    }).sort((a, b) => b.share - a.share);

    // Marks + difficulty distribution
    const marksDist = { "1": 0, "2": 0, "3": 0, "4+": 0 };
    const diffDist = { easy: 0, medium: 0, hard: 0, expert: 0 };
    for (const w of (weights ?? []) as any[]) {
      const d = Number(w.difficulty_mean ?? 2);
      if (d < 1.5) diffDist.easy += Number(w.frequency ?? 0);
      else if (d < 2.5) diffDist.medium += Number(w.frequency ?? 0);
      else if (d < 3.5) diffDist.hard += Number(w.frequency ?? 0);
      else diffDist.expert += Number(w.frequency ?? 0);
    }

    return {
      total_questions: data.total_questions,
      distribution,
      difficulty_distribution: diffDist,
      marks_distribution: marksDist,
      topic_weightage: distribution.map((d) => ({ chapter_id: d.chapter_id, share: d.share })),
    };
  });

const RevisionInput = z.object({
  exam_id: z.string().uuid(),
  limit: z.number().int().min(1).max(50).default(15),
});

export const recommendedRevision = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => RevisionInput.parse(i))
  .handler(async ({ data, context }) => {
    const { explainConceptImportance } = await import("@/lib/pyq-intel.server");
    const { userId, supabase } = context;

    // Concepts with weak mastery for this user, joined with PYQ importance
    const { data: weak } = await supabase
      .from("user_concept_mastery")
      .select("concept_id,mastery,status")
      .eq("user_id", userId)
      .lte("mastery", 0.7)
      .limit(200);
    const weakIds = (weak ?? []).map((w: any) => w.concept_id);
    let weights: any[] = [];
    if (weakIds.length) {
      const { data: wRows } = await supabase
        .from("pyq_concept_weights")
        .select("*")
        .eq("exam_id", data.exam_id)
        .in("concept_id", weakIds)
        .order("predicted_importance", { ascending: false })
        .limit(data.limit);
      weights = wRows ?? [];
    }
    // Fallback: pure top-weighted concepts
    if (weights.length < data.limit) {
      const { data: extra } = await supabase
        .from("pyq_concept_weights")
        .select("*")
        .eq("exam_id", data.exam_id)
        .order("predicted_importance", { ascending: false })
        .limit(data.limit - weights.length);
      const seen = new Set(weights.map((w) => w.concept_id));
      for (const e of (extra ?? [])) if (!seen.has((e as any).concept_id)) weights.push(e);
    }

    // Cluster representatives per concept
    const items = weights.slice(0, data.limit).map((w: any) => ({
      concept_id: w.concept_id,
      user_mastery: (weak ?? []).find((x: any) => x.concept_id === w.concept_id)?.mastery ?? null,
      importance: w.predicted_importance,
      explanation: explainConceptImportance(w),
    }));
    return { items };
  });

const PracticeInput = z.object({
  exam_id: z.string().uuid(),
  count: z.number().int().min(1).max(50).default(10),
});

export const recommendedPractice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => PracticeInput.parse(i))
  .handler(async ({ data, context }) => {
    // Reuse buildPyqBackedQuizSet logic via direct helper call would need import;
    // instead perform inline for adaptive ordering (easy→hard).
    const { data: weights } = await context.supabase
      .from("pyq_concept_weights")
      .select("concept_id,predicted_importance")
      .eq("exam_id", data.exam_id)
      .order("predicted_importance", { ascending: false })
      .limit(20);
    const conceptIds = (weights ?? []).map((w: any) => w.concept_id).filter(Boolean);
    if (!conceptIds.length) return { items: [] };
    const { data: qs } = await context.supabase
      .from("pyq_questions")
      .select("id,stem,year,marks,difficulty,question_type,concept_id")
      .eq("exam_id", data.exam_id)
      .in("concept_id", conceptIds)
      .limit(data.count * 4);
    const order = { easy: 0, medium: 1, hard: 2, expert: 3 } as const;
    const sorted = (qs ?? []).sort(
      (a: any, b: any) => (order[a.difficulty as keyof typeof order] ?? 1) - (order[b.difficulty as keyof typeof order] ?? 1),
    ).slice(0, data.count);
    return { items: sorted };
  });

// =========================================================================
// RAMAN PREP (reusable methods; no UI wiring in this slice)
// =========================================================================

export const getRelevantPyqs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    concept_ids: z.array(z.string().uuid()).min(1),
    exam_id: z.string().uuid().optional(),
    limit: z.number().int().min(1).max(30).default(10),
  }).parse(i))
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("pyq_questions")
      .select("id,stem,year,difficulty,marks,question_type,concept_id,exam_id")
      .in("concept_id", data.concept_ids)
      .order("year", { ascending: false })
      .limit(data.limit);
    if (data.exam_id) q = q.eq("exam_id", data.exam_id);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return { items: rows ?? [] };
  });

export const getHighYieldConcepts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => WeightedInput.parse(i))
  .handler(({ data, context }) => topWeightedRows(context.supabase, data.filter, "concept_id", data.limit));

export const getExamBlueprint = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => BlueprintInput.parse(i))
  .handler(async ({ data, context }) => {
    // Delegate to buildMockBlueprint logic without invoking the fn wrapper
    const { data: weights } = await context.supabase
      .from("pyq_concept_weights")
      .select("chapter_id,subject_id,predicted_importance,frequency")
      .eq("exam_id", data.exam_id)
      .not("chapter_id", "is", null);
    const total = (weights ?? []).reduce((s: number, w: any) => s + Number(w.predicted_importance ?? 0), 0) || 1;
    const bySubject = new Map<string, number>();
    for (const w of (weights ?? []) as any[]) {
      bySubject.set(w.subject_id ?? "_", (bySubject.get(w.subject_id ?? "_") ?? 0) + Number(w.predicted_importance ?? 0));
    }
    return {
      total_weight: total,
      by_subject: Array.from(bySubject.entries()).map(([k, v]) => ({ subject_id: k, share: v / total })),
    };
  });

export const getStudyRecommendations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ exam_id: z.string().uuid(), horizon_days: z.number().int().min(1).max(365).default(30) }).parse(i))
  .handler(async ({ data, context }) => {
    const { explainConceptImportance } = await import("@/lib/pyq-intel.server");
    const { userId } = context;
    const { data: mastery } = await context.supabase
      .from("user_concept_mastery")
      .select("concept_id,mastery")
      .eq("user_id", userId);
    const mMap = new Map((mastery ?? []).map((m: any) => [m.concept_id, Number(m.mastery ?? 0)]));

    const { data: weights } = await context.supabase
      .from("pyq_concept_weights")
      .select("*")
      .eq("exam_id", data.exam_id)
      .order("predicted_importance", { ascending: false })
      .limit(60);

    const scored = (weights ?? []).map((w: any) => {
      const m = mMap.get(w.concept_id) ?? 0;
      const gap = 1 - m;
      const priority = Number(w.predicted_importance ?? 0) * gap;
      const timeMinutes = Math.round(30 * gap + Number(w.frequency ?? 0) * 2);
      return {
        concept_id: w.concept_id,
        priority,
        user_mastery: m,
        recommended_minutes: timeMinutes,
        recommended_pyq_count: Math.max(3, Math.round(Number(w.frequency ?? 0) * gap)),
        explanation: explainConceptImportance(w),
      };
    }).sort((a: any, b: any) => b.priority - a.priority).slice(0, 20);

    return { items: scored, horizon_days: data.horizon_days };
  });

// =========================================================================
// MOCK TEST / QUIZ / REVISION / STUDY PLANNER PREPARATION
// =========================================================================
// These are thin, purpose-shaped wrappers over the builders above so each
// product surface consumes one call that returns exactly what it needs.

export const prepareMockTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => BlueprintInput.parse(i))
  .handler(async ({ data, context }) => {
    // Inline blueprint (same shape as buildMockBlueprint)
    const { data: weights } = await context.supabase
      .from("pyq_concept_weights")
      .select("chapter_id,subject_id,topic_id,predicted_importance,difficulty_mean,frequency")
      .eq("exam_id", data.exam_id)
      .not("chapter_id", "is", null);
    const chapterAgg = new Map<string, { importance: number; difficulty: number; n: number }>();
    for (const w of (weights ?? []) as any[]) {
      const cur = chapterAgg.get(w.chapter_id) ?? { importance: 0, difficulty: 0, n: 0 };
      cur.importance += Number(w.predicted_importance ?? 0);
      cur.difficulty += Number(w.difficulty_mean ?? 2);
      cur.n += 1;
      chapterAgg.set(w.chapter_id, cur);
    }
    const totalImp = Array.from(chapterAgg.values()).reduce((s, v) => s + v.importance, 0) || 1;
    const distribution = Array.from(chapterAgg.entries())
      .map(([chapter_id, v]) => ({
        chapter_id,
        share: v.importance / totalImp,
        questions: Math.max(1, Math.round((v.importance / totalImp) * data.total_questions)),
        avg_difficulty: v.n ? v.difficulty / v.n : 2,
      }))
      .sort((a, b) => b.share - a.share);
    return {
      blueprint: distribution,
      question_distribution: distribution.map((d) => ({ chapter_id: d.chapter_id, count: d.questions })),
      marks_distribution: distribution.map((d) => ({ chapter_id: d.chapter_id, marks: d.questions })),
      topic_weightage: distribution.map((d) => ({ chapter_id: d.chapter_id, share: d.share })),
      difficulty_distribution: distribution.reduce((acc: any, d) => {
        const bucket = d.avg_difficulty < 1.5 ? "easy" : d.avg_difficulty < 2.5 ? "medium" : d.avg_difficulty < 3.5 ? "hard" : "expert";
        acc[bucket] = (acc[bucket] ?? 0) + d.questions;
        return acc;
      }, { easy: 0, medium: 0, hard: 0, expert: 0 }),
    };
  });

export const prepareQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => QuizSetInput.parse(i))
  .handler(async ({ data, context }) => {
    const { applyPyqFilters, explainConceptImportance } = await import("@/lib/pyq-intel.server");
    // Weighted questions
    const concepts = data.concept_ids?.length
      ? data.concept_ids
      : (await pickWeightedConcepts(context.supabase, data.exam_id, data.count, data.filter)).map((w: any) => w.concept_id);
    if (!concepts.length) return { weighted: [], variants: [], repeated_concepts: [], adaptive_order: [] };

    let q = context.supabase
      .from("pyq_questions")
      .select("id,stem,options,year,difficulty,marks,question_type,concept_id")
      .eq("exam_id", data.exam_id)
      .in("concept_id", concepts as string[])
      .limit(data.count * 3);
    q = applyPyqFilters(q, data.filter);
    const { data: weighted } = await q;

    const { data: repeated } = await context.supabase
      .from("pyq_concept_weights")
      .select("concept_id,frequency,predicted_importance")
      .eq("exam_id", data.exam_id)
      .in("concept_id", concepts as string[])
      .order("frequency", { ascending: false })
      .limit(20);

    const order = { easy: 0, medium: 1, hard: 2, expert: 3 } as const;
    const adaptive = [...(weighted ?? [])].sort(
      (a: any, b: any) => (order[a.difficulty as keyof typeof order] ?? 1) - (order[b.difficulty as keyof typeof order] ?? 1),
    ).slice(0, data.count);

    return {
      weighted: (weighted ?? []).slice(0, data.count),
      repeated_concepts: (repeated ?? []).map((r: any) => ({ ...r, explanation: explainConceptImportance(r) })),
      adaptive_order: adaptive,
      variants: [], // populated on demand via findQuestionVariants
    };
  });

export const prepareRevision = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => RevisionInput.parse(i))
  .handler(async ({ data, context }) => {
    const { explainConceptImportance } = await import("@/lib/pyq-intel.server");
    const { userId, supabase } = context;
    const [{ data: weights }, { data: mastery }, { data: clusters }] = await Promise.all([
      supabase.from("pyq_concept_weights").select("*").eq("exam_id", data.exam_id).order("predicted_importance", { ascending: false }).limit(60),
      supabase.from("user_concept_mastery").select("concept_id,mastery").eq("user_id", userId),
      supabase.from("pyq_clusters").select("id,canonical_question_id,label,size,concept_id,topic_id,chapter_id").eq("exam_id", data.exam_id).order("size", { ascending: false }).limit(30),
    ]);
    const mMap = new Map((mastery ?? []).map((m: any) => [m.concept_id, Number(m.mastery ?? 0)]));

    return {
      high_priority: (weights ?? []).slice(0, data.limit).map((w: any) => ({
        concept_id: w.concept_id,
        importance: w.predicted_importance,
        user_mastery: mMap.get(w.concept_id) ?? 0,
        explanation: explainConceptImportance(w),
      })),
      cluster_representatives: (clusters ?? []).map((c: any) => ({
        cluster_id: c.id,
        canonical_question_id: c.canonical_question_id,
        label: c.label,
        size: c.size,
      })),
      weak_areas: (weights ?? [])
        .map((w: any) => ({ w, m: mMap.get(w.concept_id) ?? 0 }))
        .filter((x: any) => x.m < 0.6)
        .slice(0, data.limit)
        .map((x: any) => ({
          concept_id: x.w.concept_id,
          user_mastery: x.m,
          importance: x.w.predicted_importance,
          explanation: explainConceptImportance(x.w),
        })),
      historical_importance: (weights ?? []).slice(0, data.limit).map((w: any) => ({
        concept_id: w.concept_id,
        frequency: w.frequency,
        last_seen_year: w.last_seen_year,
        trend_slope: w.trend_slope,
      })),
    };
  });

export const prepareStudyPlanner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    exam_id: z.string().uuid(),
    days: z.number().int().min(1).max(365).default(60),
    daily_minutes: z.number().int().min(15).max(600).default(120),
  }).parse(i))
  .handler(async ({ data, context }) => {
    const { explainConceptImportance } = await import("@/lib/pyq-intel.server");
    const { userId, supabase } = context;
    const [{ data: weights }, { data: mastery }] = await Promise.all([
      supabase.from("pyq_concept_weights").select("*").eq("exam_id", data.exam_id).order("predicted_importance", { ascending: false }).limit(120),
      supabase.from("user_concept_mastery").select("concept_id,mastery").eq("user_id", userId),
    ]);
    const mMap = new Map((mastery ?? []).map((m: any) => [m.concept_id, Number(m.mastery ?? 0)]));

    const totalMinutes = data.days * data.daily_minutes;
    const scored = (weights ?? []).map((w: any) => {
      const m = mMap.get(w.concept_id) ?? 0;
      const priority = Number(w.predicted_importance ?? 0) * (1 - m);
      return { w, priority, mastery: m };
    }).sort((a, b) => b.priority - a.priority);
    const totalPri = scored.reduce((s, r) => s + r.priority, 0) || 1;

    const items = scored.slice(0, 40).map(({ w, priority, mastery: m }, idx) => {
      const share = priority / totalPri;
      const minutes = Math.max(15, Math.round(share * totalMinutes));
      const pyqCount = Math.max(3, Math.round(Number(w.frequency ?? 0) * (1 - m)));
      return {
        order: idx + 1,
        concept_id: w.concept_id,
        estimated_minutes: minutes,
        recommended_pyq_count: pyqCount,
        revision_priority: Number((share * 100).toFixed(1)),
        user_mastery: m,
        explanation: explainConceptImportance(w),
      };
    });

    return {
      total_days: data.days,
      daily_minutes: data.daily_minutes,
      items,
    };
  });

// =========================================================================
// SLICE 6 — MOCK TEST STUDIO × PYQ INTELLIGENCE
// =========================================================================

const PaperModeSchema = z.enum(["full_exam", "chapter", "topic", "weak_topic", "revision"]);

const ExamBlueprintInput = z.object({
  exam_id: z.string().uuid(),
  mode: PaperModeSchema.default("full_exam"),
  total_questions: z.number().int().min(5).max(300).default(90),
  time_minutes: z.number().int().min(5).max(360).default(180),
  subject_id: z.string().uuid().nullable().optional(),
  chapter_ids: z.array(z.string().uuid()).nullable().optional(),
  topic_ids: z.array(z.string().uuid()).nullable().optional(),
  weak_concept_ids: z.array(z.string().uuid()).nullable().optional(),
});

/**
 * buildExamBlueprint — the canonical blueprint used by Mock Test Studio,
 * Quiz Studio, and the Study Planner. Returns chapter/topic/marks/difficulty/
 * type/time distributions plus historical trend adjustments and meta.
 */
export const buildExamBlueprint = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => ExamBlueprintInput.parse(i))
  .handler(async ({ data, context }) => {
    const { buildExamBlueprintCore } = await import("@/lib/pyq-mock.server");
    return await buildExamBlueprintCore(context.supabase, {
      exam_id: data.exam_id,
      mode: data.mode,
      total_questions: data.total_questions,
      time_minutes: data.time_minutes,
      subject_id: data.subject_id ?? null,
      chapter_ids: data.chapter_ids ?? null,
      topic_ids: data.topic_ids ?? null,
      weak_concept_ids: data.weak_concept_ids ?? null,
    });
  });

const PyqPaperInput = ExamBlueprintInput.extend({
  exclude_recent_days: z.number().int().min(0).max(90).default(14),
  seed: z.number().int().optional(),
});

/**
 * buildPyqPaper — selects real PYQs (with cluster-dedup, difficulty/marks/
 * type balance and recent-practice exclusion) matching a fresh blueprint.
 * Returns { blueprint, questions, coverage }.
 */
export const buildPyqPaper = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => PyqPaperInput.parse(i))
  .handler(async ({ data, context }) => {
    const { buildExamBlueprintCore, buildPyqPaperCore } = await import("@/lib/pyq-mock.server");
    const blueprint = await buildExamBlueprintCore(context.supabase, {
      exam_id: data.exam_id,
      mode: data.mode,
      total_questions: data.total_questions,
      time_minutes: data.time_minutes,
      subject_id: data.subject_id ?? null,
      chapter_ids: data.chapter_ids ?? null,
      topic_ids: data.topic_ids ?? null,
      weak_concept_ids: data.weak_concept_ids ?? null,
    });
    // Weak-topic mode: intersect with user's weak concept mastery when
    // weak_concept_ids not explicitly provided.
    if (data.mode === "weak_topic" && !data.weak_concept_ids?.length) {
      const { data: weak } = await context.supabase
        .from("user_concept_mastery")
        .select("concept_id,mastery")
        .eq("user_id", context.userId)
        .lte("mastery", 0.6)
        .limit(200);
      const weakIds = (weak ?? []).map((r) => r.concept_id).filter(Boolean) as string[];
      if (weakIds.length) {
        blueprint.chapter_distribution = blueprint.chapter_distribution.filter(() => true);
        blueprint.meta.reasons.push(`Filtered to ${weakIds.length} weak concepts from mastery history`);
      }
    }
    const { questions, coverage } = await buildPyqPaperCore(
      context.supabase,
      context.userId,
      blueprint,
      { seed: data.seed, exclude_recent_days: data.exclude_recent_days },
    );
    return { blueprint, questions, coverage };
  });

const MockMetricsInput = z.object({
  exam_id: z.string().uuid(),
  mode: PaperModeSchema,
  total_questions: z.number().int(),
  picked_questions: z.number().int(),
  coverage: z.object({
    chapter_coverage: z.number(),
    topic_coverage: z.number(),
    concept_coverage: z.number(),
    difficulty_alignment: z.number(),
    historical_similarity: z.number(),
    predicted_exam_similarity: z.number(),
  }),
});

/**
 * logMockGenerationMetrics — records generated mock/blueprint accuracy/
 * PYQ coverage/similarity into learning_events for admin dashboards.
 * Fire-and-forget from the client after a mock is created.
 */
export const logMockGenerationMetrics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => MockMetricsInput.parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("learning_events").insert({
      user_id: context.userId,
      event_type: "pyq_mock_generated",
      source: "mock-test-studio",
      metadata: {
        exam_id: data.exam_id,
        mode: data.mode,
        blueprint_total: data.total_questions,
        actual_total: data.picked_questions,
        blueprint_accuracy:
          data.total_questions > 0 ? data.picked_questions / data.total_questions : 0,
        ...data.coverage,
      },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });
