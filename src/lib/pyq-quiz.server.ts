// Slice 7 — Quiz Studio × PYQ Intelligence (server helpers).
//
// Central dispatcher for adaptive PYQ-backed quiz generation. Reuses the
// same pool + cluster-dedup semantics as the mock builder, but shapes
// results for the Quiz Studio (smaller size, single-mode, explainability
// baked in). Do NOT import from *.functions.ts at module scope — server
// functions load this inside their handler bodies.

import type { SupabaseClient } from "@supabase/supabase-js";

export type QuizMode =
  | "high_yield"
  | "frequent"
  | "trending"
  | "weak"
  | "revision"
  | "variants"
  | "adaptive_mixed"
  | "last_5_years"
  | "chapter_focus"
  | "topic_focus";

export type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

export type PickedPyq = {
  id: string;
  stem: string;
  options: JsonValue;
  correct_answer: JsonValue;
  explanation: string | null;
  year: number | null;
  marks: number | null;
  difficulty: "easy" | "medium" | "hard" | "expert" | string;
  question_type: string;
  concept_id: string | null;
  chapter_id: string | null;
  topic_id: string | null;
  subject_id: string | null;
  exam_id: string;
  cluster_id: string | null;
  weight_score: number;
  hint?: string | null;
};

export type QuizBlueprint = {
  mode: QuizMode;
  exam_id: string;
  target_count: number;
  years_analyzed: number[];
  pyqs_analyzed: number;
  concepts_covered: string[];
  chapters_covered: string[];
  topics_covered: string[];
  difficulty_distribution: { easy: number; medium: number; hard: number; expert: number };
  question_type_distribution: Record<string, number>;
  selection_reasons: string[];
  generated_at: string;
};

export type PyqQuizResult = {
  questions: PickedPyq[];
  blueprint: QuizBlueprint;
};

type BuildArgs = {
  exam_id: string;
  mode: QuizMode;
  count: number;
  subject_id?: string | null;
  chapter_id?: string | null;
  topic_id?: string | null;
  seed_question_id?: string | null;
  year_from?: number | null;
  year_to?: number | null;
  difficulty?: "easy" | "medium" | "hard" | null;
  allow_variants?: boolean;
  exclude_recent_days?: number;
};

const QCOLS =
  "id,stem,options,correct_answer,explanation,year,marks,difficulty,question_type,concept_id,chapter_id,topic_id,subject_id,exam_id,quality_score,times_asked";

const USABLE_TYPES = new Set([
  "mcq_single",
  "mcq_multi",
  "msq",
  "true_false",
  "numerical",
  "assertion_reason",
  "fill_blank",
  "short",
  "one_word",
]);

export async function buildPyqQuizCore(
  supabase: SupabaseClient,
  userId: string,
  args: BuildArgs,
): Promise<PyqQuizResult> {
  const count = Math.max(1, Math.min(50, args.count));
  const excludeIds = await fetchRecentAttemptIds(supabase, userId, args.exclude_recent_days ?? 14);

  // Dispatch to concept selection strategy.
  const strategy = await pickStrategy(supabase, userId, args);
  const conceptIds = strategy.concept_ids;
  const reasons: string[] = [...strategy.reasons];

  // Fetch pool.
  let pool = await fetchPool(supabase, {
    exam_id: args.exam_id,
    concept_ids: conceptIds,
    chapter_id: args.chapter_id ?? null,
    topic_id: args.topic_id ?? null,
    subject_id: args.subject_id ?? null,
    year_from: args.year_from ?? null,
    year_to: args.year_to ?? null,
    difficulty: args.difficulty ?? null,
    limit: count * 6,
  });

  // Variants mode: replace pool with variants of the seed question's cluster.
  if (args.mode === "variants" && args.seed_question_id) {
    pool = await fetchVariantsPool(supabase, args.exam_id, args.seed_question_id, count * 3);
    reasons.push("Pool restricted to same-cluster variants of the seed question");
  }

  // Balanced selection (dedup by cluster unless variants).
  const picked = selectBalanced(pool, count, {
    excludeIds,
    dedupClusters: args.mode !== "variants",
    allowSameConceptRepeat: args.mode === "variants" || args.mode === "chapter_focus" || args.mode === "topic_focus",
    perConcept: Math.max(1, Math.ceil(count / Math.max(1, conceptIds.length))),
  });

  // Adaptive_mixed: sort easy → hard.
  if (args.mode === "adaptive_mixed") {
    const order = { easy: 0, medium: 1, hard: 2, expert: 3 } as Record<string, number>;
    picked.sort((a, b) => (order[a.difficulty] ?? 1) - (order[b.difficulty] ?? 1));
  }

  // Blueprint metadata.
  const years = new Set<number>();
  const concepts = new Set<string>();
  const chapters = new Set<string>();
  const topics = new Set<string>();
  const diff = { easy: 0, medium: 0, hard: 0, expert: 0 };
  const typeDist: Record<string, number> = {};
  for (const q of picked) {
    if (q.year != null) years.add(q.year);
    if (q.concept_id) concepts.add(q.concept_id);
    if (q.chapter_id) chapters.add(q.chapter_id);
    if (q.topic_id) topics.add(q.topic_id);
    const b = (q.difficulty in diff ? q.difficulty : "medium") as keyof typeof diff;
    diff[b] += 1;
    typeDist[q.question_type] = (typeDist[q.question_type] ?? 0) + 1;
  }

  reasons.push(
    `Sampled ${picked.length} PYQs across ${chapters.size} chapters and ${topics.size} topics`,
    `Covered ${concepts.size} concepts spanning ${years.size} exam years`,
    `Cluster dedup: ${args.mode !== "variants" ? "on" : "off (variants mode)"}`,
    `Recent-attempt exclusion: last ${args.exclude_recent_days ?? 14} days`,
  );

  return {
    questions: picked,
    blueprint: {
      mode: args.mode,
      exam_id: args.exam_id,
      target_count: count,
      years_analyzed: [...years].sort((a, b) => b - a),
      pyqs_analyzed: pool.length,
      concepts_covered: [...concepts],
      chapters_covered: [...chapters],
      topics_covered: [...topics],
      difficulty_distribution: diff,
      question_type_distribution: typeDist,
      selection_reasons: reasons,
      generated_at: new Date().toISOString(),
    },
  };
}

// ---------- Strategy: which concepts to draw from ------------------------

type Strategy = { concept_ids: string[]; reasons: string[] };

async function pickStrategy(
  supabase: SupabaseClient,
  userId: string,
  args: BuildArgs,
): Promise<Strategy> {
  switch (args.mode) {
    case "high_yield":
      return withWeights(supabase, args, "predicted_importance", "Top concepts by predicted importance (PYQ weighted).");
    case "frequent":
      return withWeights(supabase, args, "weighted_frequency", "Concepts most frequently asked historically.");
    case "trending":
      return withWeights(supabase, args, "trend_slope", "Concepts trending upward in recent years.");
    case "weak":
      return withWeakConcepts(supabase, userId, args);
    case "revision":
      return withRevisionConcepts(supabase, userId, args);
    case "adaptive_mixed":
      return withMixedConcepts(supabase, userId, args);
    case "last_5_years": {
      const s = await withWeights(supabase, args, "predicted_importance", "Top concepts within the last 5 exam years.");
      return { ...s, reasons: [...s.reasons, "Year window auto-narrowed to last 5 years"] };
    }
    case "chapter_focus":
    case "topic_focus":
    case "variants":
      return { concept_ids: [], reasons: [`Mode ${args.mode}: pool filtered directly, no concept prefilter`] };
    default:
      return { concept_ids: [], reasons: ["No concept prefilter"] };
  }
}

async function withWeights(
  supabase: SupabaseClient,
  args: BuildArgs,
  orderCol: "predicted_importance" | "weighted_frequency" | "trend_slope",
  reason: string,
): Promise<Strategy> {
  let q = supabase
    .from("pyq_concept_weights")
    .select("concept_id")
    .eq("exam_id", args.exam_id)
    .not("concept_id", "is", null)
    .order(orderCol, { ascending: false })
    .limit(40);
  if (args.subject_id) q = q.eq("subject_id", args.subject_id);
  if (args.chapter_id) q = q.eq("chapter_id", args.chapter_id);
  if (args.topic_id) q = q.eq("topic_id", args.topic_id);
  const { data } = await q;
  const ids = ((data ?? []) as Array<{ concept_id: string | null }>)
    .map((r) => r.concept_id)
    .filter((v): v is string => !!v);
  return { concept_ids: ids, reasons: [reason] };
}

async function withWeakConcepts(supabase: SupabaseClient, userId: string, args: BuildArgs): Promise<Strategy> {
  const { data } = await supabase
    .from("user_concept_mastery")
    .select("concept_id,mastery")
    .eq("user_id", userId)
    .lt("mastery", 0.6)
    .order("mastery", { ascending: true })
    .limit(20);
  const ids = ((data ?? []) as Array<{ concept_id: string }>).map((r) => r.concept_id).filter(Boolean);
  if (ids.length === 0) {
    // Fallback: cold-start → high-yield weights
    return withWeights(supabase, args, "predicted_importance", "No weak concepts yet — fell back to high-yield.");
  }
  return { concept_ids: ids, reasons: [`Your ${ids.length} weakest concepts (mastery < 60%)`] };
}

async function withRevisionConcepts(supabase: SupabaseClient, userId: string, args: BuildArgs): Promise<Strategy> {
  // Recent mistakes → their concepts
  const { data: mistakes } = await supabase
    .from("mistakes")
    .select("concept_id,created_at")
    .eq("user_id", userId)
    .not("concept_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(80);
  const set = new Set<string>();
  for (const m of (mistakes ?? []) as Array<{ concept_id: string }>) {
    if (m.concept_id) set.add(m.concept_id);
    if (set.size >= 20) break;
  }
  if (set.size === 0) {
    return withWeights(supabase, args, "predicted_importance", "No recent mistakes — revision falls back to high-yield.");
  }
  return { concept_ids: [...set], reasons: [`Revising ${set.size} concepts tied to recent mistakes`] };
}

async function withMixedConcepts(supabase: SupabaseClient, userId: string, args: BuildArgs): Promise<Strategy> {
  const [hy, weak, trending] = await Promise.all([
    withWeights(supabase, args, "predicted_importance", "high-yield"),
    withWeakConcepts(supabase, userId, args),
    withWeights(supabase, args, "trend_slope", "trending"),
  ]);
  const set = new Set<string>();
  const cap = 30;
  const drainOne = (src: string[]) => { for (const id of src) { if (set.size >= cap) return; set.add(id); } };
  // Interleave for diversity.
  const maxLen = Math.max(hy.concept_ids.length, weak.concept_ids.length, trending.concept_ids.length);
  for (let i = 0; i < maxLen && set.size < cap; i++) {
    if (weak.concept_ids[i]) set.add(weak.concept_ids[i]);
    if (hy.concept_ids[i]) set.add(hy.concept_ids[i]);
    if (trending.concept_ids[i]) set.add(trending.concept_ids[i]);
  }
  drainOne([...hy.concept_ids, ...weak.concept_ids, ...trending.concept_ids]);
  return {
    concept_ids: [...set],
    reasons: [
      `Adaptive mix — weak concepts + high-yield + trending topics`,
      `Total pool: ${set.size} concepts (weak-first ordering)`,
    ],
  };
}

// ---------- Pool fetching -----------------------------------------------

async function fetchPool(
  supabase: SupabaseClient,
  args: {
    exam_id: string;
    concept_ids: string[];
    chapter_id: string | null;
    topic_id: string | null;
    subject_id: string | null;
    year_from: number | null;
    year_to: number | null;
    difficulty: string | null;
    limit: number;
  },
): Promise<PickedPyq[]> {
  let q = supabase
    .from("pyq_questions")
    .select(QCOLS)
    .eq("exam_id", args.exam_id)
    .order("year", { ascending: false })
    .limit(args.limit);
  if (args.concept_ids.length > 0) q = q.in("concept_id", args.concept_ids);
  if (args.chapter_id) q = q.eq("chapter_id", args.chapter_id);
  if (args.topic_id) q = q.eq("topic_id", args.topic_id);
  if (args.subject_id) q = q.eq("subject_id", args.subject_id);
  if (args.year_from != null) q = q.gte("year", args.year_from);
  if (args.year_to != null) q = q.lte("year", args.year_to);
  if (args.difficulty) q = q.eq("difficulty", args.difficulty);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return hydratePool(supabase, (data ?? []) as Array<Record<string, unknown>>);
}

async function fetchVariantsPool(
  supabase: SupabaseClient,
  examId: string,
  seedId: string,
  limit: number,
): Promise<PickedPyq[]> {
  const { data: mem } = await supabase
    .from("pyq_question_clusters")
    .select("cluster_id")
    .eq("question_id", seedId)
    .maybeSingle();
  const clusterId = (mem as { cluster_id?: string } | null)?.cluster_id;
  if (!clusterId) return [];
  const { data: mates } = await supabase
    .from("pyq_question_clusters")
    .select("question_id")
    .eq("cluster_id", clusterId)
    .limit(limit);
  const ids = ((mates ?? []) as Array<{ question_id: string }>).map((r) => r.question_id);
  if (ids.length === 0) return [];
  const { data } = await supabase
    .from("pyq_questions")
    .select(QCOLS)
    .eq("exam_id", examId)
    .in("id", ids)
    .order("year", { ascending: false });
  return hydratePool(supabase, (data ?? []) as Array<Record<string, unknown>>);
}

async function hydratePool(
  supabase: SupabaseClient,
  rows: Array<Record<string, unknown>>,
): Promise<PickedPyq[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id as string);
  const { data: mems } = await supabase
    .from("pyq_question_clusters")
    .select("question_id,cluster_id")
    .in("question_id", ids);
  const clusterMap = new Map<string, string>();
  for (const m of (mems ?? []) as Array<{ question_id: string; cluster_id: string }>) {
    clusterMap.set(m.question_id, m.cluster_id);
  }
  return rows
    .filter((r) => USABLE_TYPES.has(String(r.question_type ?? "")))
    .map((r) => ({
      id: r.id as string,
      stem: (r.stem as string) ?? "",
      options: (r.options as JsonValue) ?? null,
      correct_answer: (r.correct_answer as JsonValue) ?? null,
      explanation: (r.explanation as string | null) ?? null,
      year: (r.year as number | null) ?? null,
      marks: (r.marks as number | null) ?? null,
      difficulty: (r.difficulty as string) ?? "medium",
      question_type: (r.question_type as string) ?? "mcq_single",
      concept_id: (r.concept_id as string | null) ?? null,
      chapter_id: (r.chapter_id as string | null) ?? null,
      topic_id: (r.topic_id as string | null) ?? null,
      subject_id: (r.subject_id as string | null) ?? null,
      exam_id: r.exam_id as string,
      cluster_id: clusterMap.get(r.id as string) ?? null,
      weight_score:
        (Number(r.quality_score ?? 0) || 0) * 0.4 +
        Math.min(20, Number(r.times_asked ?? 0)) * 0.6,
      hint: null,
    }));
}

// ---------- Balanced selection -----------------------------------------

function selectBalanced(
  pool: PickedPyq[],
  need: number,
  opts: {
    excludeIds: Set<string>;
    dedupClusters: boolean;
    allowSameConceptRepeat: boolean;
    perConcept: number;
  },
): PickedPyq[] {
  const candidates = pool
    .filter((q) => !opts.excludeIds.has(q.id))
    .map((q) => ({ q, score: q.weight_score + Math.random() * 0.4 }))
    .sort((a, b) => b.score - a.score);

  const picked: PickedPyq[] = [];
  const usedClusters = new Set<string>();
  const perConceptBucket = new Map<string, number>();
  const perTypeBucket = new Map<string, number>();
  const typeCap = Math.max(2, Math.ceil(need * 0.65));

  for (const { q } of candidates) {
    if (picked.length >= need) break;
    if (opts.dedupClusters && q.cluster_id && usedClusters.has(q.cluster_id)) continue;
    if (!opts.allowSameConceptRepeat) {
      const key = q.concept_id ?? "_";
      const n = perConceptBucket.get(key) ?? 0;
      if (n >= opts.perConcept) continue;
      perConceptBucket.set(key, n + 1);
    }
    const tn = perTypeBucket.get(q.question_type) ?? 0;
    if (tn >= typeCap) continue;
    perTypeBucket.set(q.question_type, tn + 1);
    picked.push(q);
    if (q.cluster_id) usedClusters.add(q.cluster_id);
  }
  return picked;
}

// ---------- Recent-attempt exclusion ------------------------------------

async function fetchRecentAttemptIds(
  supabase: SupabaseClient,
  userId: string,
  windowDays: number,
): Promise<Set<string>> {
  if (windowDays <= 0) return new Set();
  const since = new Date(Date.now() - windowDays * 86_400_000).toISOString();
  const { data } = await supabase
    .from("pyq_session_attempts")
    .select("question_id")
    .eq("user_id", userId)
    .gte("answered_at", since)
    .limit(1000);
  return new Set(((data ?? []) as Array<{ question_id: string }>).map((r) => r.question_id));
}
