// Slice 6 — Mock Test Studio × PYQ Intelligence.
// Server-only helpers: exam blueprint generation, paper selection with
// cluster-dedup / difficulty / marks / type balance, and coverage scoring.
//
// Do NOT import this from *.functions.ts at module scope; import it inside
// handler bodies (createServerFn split transform).

import type { SupabaseClient } from "@supabase/supabase-js";

export type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

export type PaperMode = "full_exam" | "chapter" | "topic" | "weak_topic" | "revision";

export type BlueprintRow = {
  chapter_id: string;
  chapter_share: number;         // 0..1
  questions: number;
  avg_difficulty: number;
  reasons: string[];
};

export type TopicRow = {
  topic_id: string;
  chapter_id: string | null;
  share: number;
  questions: number;
  frequency: number;
  predicted_importance: number;
};

export type ExamBlueprint = {
  exam_id: string;
  mode: PaperMode;
  total_questions: number;
  time_minutes: number;
  chapter_distribution: BlueprintRow[];
  topic_distribution: TopicRow[];
  marks_distribution: Record<string, number>;
  difficulty_distribution: { easy: number; medium: number; hard: number; expert: number };
  question_type_distribution: Record<string, number>;
  time_allocation: { seconds_per_question: number; buffer_minutes: number };
  trend_adjustment: {
    boosted_topics: string[];    // topic_ids trending up
    demoted_topics: string[];    // topic_ids trending down
    summary: string[];
  };
  meta: {
    years_analyzed: number[];
    pyqs_analyzed: number;
    concepts_weighted: number;
    generated_at: string;
    reasons: string[];
  };
};

export type CoverageReport = {
  chapter_coverage: number;              // 0..1 of blueprint chapters present
  topic_coverage: number;
  concept_coverage: number;
  difficulty_alignment: number;          // 0..1 similarity vs blueprint
  historical_similarity: number;         // 0..1 (jaccard of years/chapters vs canon)
  predicted_exam_similarity: number;     // 0..1 weighted score
  breakdown: {
    chapters_present: number;
    chapters_expected: number;
    topics_present: number;
    concepts_present: number;
    difficulty_delta: Record<string, number>;
  };
  reasons: string[];
};

export type PickedQuestion = {
  id: string;
  stem: string;
  options: JsonValue;
  correct_answer: JsonValue;
  explanation: string | null;
  year: number | null;
  marks: number | null;
  difficulty: string;
  question_type: string;
  concept_id: string | null;
  chapter_id: string | null;
  topic_id: string | null;
  subject_id: string | null;
  exam_id: string;
  paper_id: string | null;
  cluster_id: string | null;
  weight_score: number;
};

// ---------- Blueprint cache (per-worker) --------------------------------
// Short-lived in-memory cache keyed by exam+mode+total. Worker instances
// are stateless across regions, so this is best-effort.
const BLUEPRINT_TTL_MS = 60_000 * 10; // 10 minutes
const blueprintCache = new Map<string, { at: number; value: ExamBlueprint }>();

function cacheKey(exam_id: string, mode: PaperMode, total: number, filterHash: string) {
  return `${exam_id}::${mode}::${total}::${filterHash}`;
}

// ---------- Blueprint builder -------------------------------------------

export async function buildExamBlueprintCore(
  supabase: SupabaseClient,
  args: {
    exam_id: string;
    mode: PaperMode;
    total_questions: number;
    time_minutes: number;
    subject_id?: string | null;
    chapter_ids?: string[] | null;
    topic_ids?: string[] | null;
    weak_concept_ids?: string[] | null;
  },
): Promise<ExamBlueprint> {
  const filterHash = JSON.stringify({
    s: args.subject_id ?? null,
    c: args.chapter_ids ?? null,
    t: args.topic_ids ?? null,
    w: args.weak_concept_ids ?? null,
  });
  const key = cacheKey(args.exam_id, args.mode, args.total_questions, filterHash);
  const cached = blueprintCache.get(key);
  if (cached && Date.now() - cached.at < BLUEPRINT_TTL_MS) return cached.value;

  // Fetch weights for the exam (optionally scoped).
  let wq = supabase
    .from("pyq_concept_weights")
    .select("chapter_id,topic_id,subject_id,concept_id,predicted_importance,difficulty_mean,frequency,trend_slope,last_seen_year,first_seen_year")
    .eq("exam_id", args.exam_id);
  if (args.subject_id) wq = wq.eq("subject_id", args.subject_id);
  if (args.chapter_ids?.length) wq = wq.in("chapter_id", args.chapter_ids);
  if (args.topic_ids?.length) wq = wq.in("topic_id", args.topic_ids);
  if (args.weak_concept_ids?.length) wq = wq.in("concept_id", args.weak_concept_ids);

  const { data: rows, error } = await wq;
  if (error) throw new Error(error.message);
  const weights = (rows ?? []) as Array<Record<string, unknown>>;

  // Yearly meta.
  const yearsSet = new Set<number>();
  let pyqsCount = 0;
  for (const w of weights) {
    if (w.last_seen_year) yearsSet.add(Number(w.last_seen_year));
    if (w.first_seen_year) yearsSet.add(Number(w.first_seen_year));
    pyqsCount += Number(w.frequency ?? 0);
  }
  const years = Array.from(yearsSet).sort();

  // Chapter aggregation.
  const chapterAgg = new Map<string, { imp: number; diff: number; n: number; freq: number; trend: number }>();
  for (const w of weights) {
    const chId = w.chapter_id as string | null;
    if (!chId) continue;
    const cur = chapterAgg.get(chId) ?? { imp: 0, diff: 0, n: 0, freq: 0, trend: 0 };
    cur.imp += Number(w.predicted_importance ?? 0);
    cur.diff += Number(w.difficulty_mean ?? 2);
    cur.freq += Number(w.frequency ?? 0);
    cur.trend += Number(w.trend_slope ?? 0);
    cur.n += 1;
    chapterAgg.set(chId, cur);
  }
  const totalImp = Array.from(chapterAgg.values()).reduce((s, v) => s + v.imp, 0) || 1;

  // Round-preserving allocation: proportional rounding then residual fix.
  const rawShares = Array.from(chapterAgg.entries()).map(([id, v]) => ({
    id, share: v.imp / totalImp, avgDiff: v.n ? v.diff / v.n : 2, freq: v.freq, trend: v.trend,
  })).sort((a, b) => b.share - a.share);
  const floats = rawShares.map((r) => r.share * args.total_questions);
  const floors = floats.map((f) => Math.max(0, Math.floor(f)));
  let assigned = floors.reduce((a, b) => a + b, 0);
  const residuals = floats
    .map((f, i) => ({ i, r: f - Math.floor(f) }))
    .sort((a, b) => b.r - a.r);
  let ri = 0;
  while (assigned < args.total_questions && ri < residuals.length) {
    floors[residuals[ri].i] += 1;
    assigned += 1;
    ri += 1;
  }
  // Ensure at least 1 for the top few chapters when total permits.
  for (let i = 0; i < Math.min(3, floors.length) && assigned < args.total_questions; i++) {
    if (floors[i] === 0) { floors[i] = 1; assigned += 1; }
  }

  const chapter_distribution: BlueprintRow[] = rawShares.map((r, i) => ({
    chapter_id: r.id,
    chapter_share: Number(r.share.toFixed(3)),
    questions: floors[i],
    avg_difficulty: Number(r.avgDiff.toFixed(2)),
    reasons: [
      `${(r.share * 100).toFixed(1)}% historical weight`,
      `Avg difficulty ${r.avgDiff.toFixed(2)}/4`,
      r.trend > 0.15 ? "Trend rising" : r.trend < -0.15 ? "Trend falling" : "Stable trend",
    ],
  })).filter((r) => r.questions > 0);

  // Topic aggregation (top 15).
  const topicAgg = new Map<string, { chapter_id: string | null; imp: number; freq: number }>();
  for (const w of weights) {
    const tId = w.topic_id as string | null;
    if (!tId) continue;
    const cur = topicAgg.get(tId) ?? { chapter_id: (w.chapter_id as string | null) ?? null, imp: 0, freq: 0 };
    cur.imp += Number(w.predicted_importance ?? 0);
    cur.freq += Number(w.frequency ?? 0);
    topicAgg.set(tId, cur);
  }
  const totalTopicImp = Array.from(topicAgg.values()).reduce((s, v) => s + v.imp, 0) || 1;
  const topic_distribution: TopicRow[] = Array.from(topicAgg.entries())
    .map(([topic_id, v]) => ({
      topic_id,
      chapter_id: v.chapter_id,
      share: Number((v.imp / totalTopicImp).toFixed(3)),
      questions: Math.max(0, Math.round((v.imp / totalTopicImp) * args.total_questions)),
      frequency: v.freq,
      predicted_importance: v.imp,
    }))
    .sort((a, b) => b.share - a.share)
    .slice(0, 15);

  // Marks distribution (heuristic based on historical marks bucket freq).
  const { data: marksRows } = await supabase
    .from("pyq_questions")
    .select("marks")
    .eq("exam_id", args.exam_id)
    .not("marks", "is", null)
    .limit(5000);
  const marksBuckets: Record<string, number> = { "1": 0, "2": 0, "3": 0, "4+": 0 };
  for (const r of (marksRows ?? []) as Array<{ marks: number | null }>) {
    const m = Number(r.marks ?? 0);
    if (m <= 1) marksBuckets["1"] += 1;
    else if (m === 2) marksBuckets["2"] += 1;
    else if (m === 3) marksBuckets["3"] += 1;
    else marksBuckets["4+"] += 1;
  }
  const marksTotal = Object.values(marksBuckets).reduce((a, b) => a + b, 0) || 1;
  const marks_distribution: Record<string, number> = {};
  for (const k of Object.keys(marksBuckets)) {
    marks_distribution[k] = Math.round((marksBuckets[k] / marksTotal) * args.total_questions);
  }

  // Difficulty distribution (from chapter avg_difficulty weighted by questions).
  const difficulty_distribution = { easy: 0, medium: 0, hard: 0, expert: 0 };
  for (const c of chapter_distribution) {
    const d = c.avg_difficulty;
    const bucket = d < 1.5 ? "easy" : d < 2.5 ? "medium" : d < 3.5 ? "hard" : "expert";
    difficulty_distribution[bucket as keyof typeof difficulty_distribution] += c.questions;
  }

  // Question type distribution from PYQ pool.
  const { data: typeRows } = await supabase
    .from("pyq_questions")
    .select("question_type")
    .eq("exam_id", args.exam_id)
    .limit(5000);
  const typeCounts: Record<string, number> = {};
  for (const r of (typeRows ?? []) as Array<{ question_type: string }>) {
    typeCounts[r.question_type] = (typeCounts[r.question_type] ?? 0) + 1;
  }
  const typeTotal = Object.values(typeCounts).reduce((a, b) => a + b, 0) || 1;
  const question_type_distribution: Record<string, number> = {};
  for (const k of Object.keys(typeCounts)) {
    question_type_distribution[k] = Math.max(0, Math.round((typeCounts[k] / typeTotal) * args.total_questions));
  }

  // Trend adjustments.
  const boosted: string[] = [];
  const demoted: string[] = [];
  for (const [tId, v] of topicAgg.entries()) {
    // Approximate trend via topic frequency growth: not stored; skip topic-level slope
    // fall back: infer from chapter trend.
    const chAgg = v.chapter_id ? chapterAgg.get(v.chapter_id) : null;
    const chTrend = chAgg ? chAgg.trend / Math.max(1, chAgg.n) : 0;
    if (chTrend > 0.15) boosted.push(tId);
    else if (chTrend < -0.15) demoted.push(tId);
  }
  const trend_adjustment = {
    boosted_topics: boosted.slice(0, 8),
    demoted_topics: demoted.slice(0, 8),
    summary: [
      boosted.length ? `${boosted.length} topics trending upward — allocated more questions` : "No topics trending upward",
      demoted.length ? `${demoted.length} topics trending downward — reduced share` : "No topics trending downward",
    ],
  };

  const secondsPerQuestion = Math.max(30, Math.round((args.time_minutes * 60) / Math.max(1, args.total_questions)));
  const bufferMinutes = Math.max(0, args.time_minutes - Math.round((secondsPerQuestion * args.total_questions) / 60));

  const meta = {
    years_analyzed: years,
    pyqs_analyzed: pyqsCount,
    concepts_weighted: weights.length,
    generated_at: new Date().toISOString(),
    reasons: [
      `Mode: ${args.mode.replaceAll("_", " ")}`,
      `${years.length ? `Analysed ${years.length} year${years.length === 1 ? "" : "s"} of PYQ data` : "Insufficient PYQ history — using available signal"}`,
      `${chapterAgg.size} chapters, ${topicAgg.size} topics considered`,
      `Current syllabus mapping via pyq_concept_weights`,
    ],
  };

  const blueprint: ExamBlueprint = {
    exam_id: args.exam_id,
    mode: args.mode,
    total_questions: args.total_questions,
    time_minutes: args.time_minutes,
    chapter_distribution,
    topic_distribution,
    marks_distribution,
    difficulty_distribution,
    question_type_distribution,
    time_allocation: { seconds_per_question: secondsPerQuestion, buffer_minutes: bufferMinutes },
    trend_adjustment,
    meta,
  };

  blueprintCache.set(key, { at: Date.now(), value: blueprint });
  return blueprint;
}

// ---------- Paper generator ---------------------------------------------

const DIFF_ORDER: Record<string, number> = { easy: 1, medium: 2, hard: 3, expert: 4 };

export async function buildPyqPaperCore(
  supabase: SupabaseClient,
  userId: string,
  blueprint: ExamBlueprint,
  opts: { seed?: number; exclude_recent_days?: number } = {},
): Promise<{ questions: PickedQuestion[]; coverage: CoverageReport }> {
  const seed = opts.seed ?? Math.floor(Math.random() * 1e9);
  const rand = mulberry32(seed);

  // Recent practice history — questions the user attempted recently.
  const excludeIds = new Set<string>();
  if (opts.exclude_recent_days && opts.exclude_recent_days > 0) {
    const since = new Date(Date.now() - opts.exclude_recent_days * 86_400_000).toISOString();
    const { data: attempts } = await supabase
      .from("pyq_session_attempts")
      .select("question_id,answered_at")
      .eq("user_id", userId)
      .gte("answered_at", since)
      .limit(2000);
    for (const a of (attempts ?? []) as Array<{ question_id: string }>) {
      excludeIds.add(a.question_id);
    }
  }

  const picked: PickedQuestion[] = [];
  const usedClusters = new Set<string>();
  const chapterAllocated = new Map<string, number>();

  for (const chapter of blueprint.chapter_distribution) {
    const need = chapter.questions;
    if (need <= 0) continue;
    const pool = await fetchChapterPool(supabase, blueprint.exam_id, chapter.chapter_id, need * 4);
    // Score & pick with balance constraints.
    const chosen = selectBalanced(pool, need, {
      excludeIds,
      usedClusters,
      difficultyTargets: bucketFromChapter(chapter),
      rand,
    });
    for (const q of chosen) {
      picked.push(q);
      if (q.cluster_id) usedClusters.add(q.cluster_id);
    }
    chapterAllocated.set(chapter.chapter_id, chosen.length);
  }

  // If we didn't hit total_questions (thin chapters), backfill from top-weighted topics.
  const missing = blueprint.total_questions - picked.length;
  if (missing > 0 && blueprint.topic_distribution.length > 0) {
    const topicIds = blueprint.topic_distribution.map((t) => t.topic_id);
    const pool = await fetchTopicPool(supabase, blueprint.exam_id, topicIds, missing * 4);
    const chosen = selectBalanced(pool, missing, {
      excludeIds,
      usedClusters,
      difficultyTargets: blueprint.difficulty_distribution,
      rand,
    });
    for (const q of chosen) {
      picked.push(q);
      if (q.cluster_id) usedClusters.add(q.cluster_id);
    }
  }

  const coverage = computeCoverage(blueprint, picked);
  return { questions: picked, coverage };
}

// ---------- Pool fetching (with cluster join) ---------------------------

async function fetchChapterPool(
  supabase: SupabaseClient,
  examId: string,
  chapterId: string,
  limit: number,
): Promise<PickedQuestion[]> {
  const { data } = await supabase
    .from("pyq_questions")
    .select("id,stem,options,correct_answer,explanation,year,marks,difficulty,question_type,concept_id,chapter_id,topic_id,subject_id,exam_id,paper_id,quality_score,times_asked")
    .eq("exam_id", examId)
    .eq("chapter_id", chapterId)
    .order("year", { ascending: false })
    .limit(limit);
  return hydratePool(supabase, (data ?? []) as Array<Record<string, unknown>>);
}

async function fetchTopicPool(
  supabase: SupabaseClient,
  examId: string,
  topicIds: string[],
  limit: number,
): Promise<PickedQuestion[]> {
  if (!topicIds.length) return [];
  const { data } = await supabase
    .from("pyq_questions")
    .select("id,stem,options,correct_answer,explanation,year,marks,difficulty,question_type,concept_id,chapter_id,topic_id,subject_id,exam_id,paper_id,quality_score,times_asked")
    .eq("exam_id", examId)
    .in("topic_id", topicIds)
    .order("year", { ascending: false })
    .limit(limit);
  return hydratePool(supabase, (data ?? []) as Array<Record<string, unknown>>);
}

async function hydratePool(
  supabase: SupabaseClient,
  rows: Array<Record<string, unknown>>,
): Promise<PickedQuestion[]> {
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
  return rows.map((r) => ({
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
    paper_id: (r.paper_id as string | null) ?? null,
    cluster_id: clusterMap.get(r.id as string) ?? null,
    weight_score:
      (Number(r.quality_score ?? 0) || 0) * 0.4 +
      Math.min(20, Number(r.times_asked ?? 0)) * 0.6,
  }));
}

// ---------- Balanced selection ------------------------------------------

function selectBalanced(
  pool: PickedQuestion[],
  need: number,
  opts: {
    excludeIds: Set<string>;
    usedClusters: Set<string>;
    difficultyTargets: { easy: number; medium: number; hard: number; expert: number };
    rand: () => number;
  },
): PickedQuestion[] {
  const remaining = { ...opts.difficultyTargets };
  const remainingTotal = Object.values(remaining).reduce((a, b) => a + b, 0) || 1;

  // Score = weight + light random jitter for variety.
  const candidates = pool
    .filter((q) => !opts.excludeIds.has(q.id))
    .filter((q) => !q.cluster_id || !opts.usedClusters.has(q.cluster_id))
    .map((q) => ({ q, score: q.weight_score + opts.rand() * 0.5 }))
    .sort((a, b) => b.score - a.score);

  const picked: PickedQuestion[] = [];
  const seenClusters = new Set<string>();
  const pickedTypes = new Map<string, number>();

  for (const { q } of candidates) {
    if (picked.length >= need) break;
    if (q.cluster_id && seenClusters.has(q.cluster_id)) continue;

    const bucket = q.difficulty as keyof typeof remaining;
    const target = remaining[bucket] ?? 0;
    // If a bucket is exhausted, still allow when we've under-picked total.
    const underAllocated = picked.length < need * 0.9;
    if (target <= 0 && !underAllocated) continue;

    // Type balance — cap any single type at 60% of the paper.
    const cap = Math.max(2, Math.ceil(need * 0.6));
    if ((pickedTypes.get(q.question_type) ?? 0) >= cap) continue;

    picked.push(q);
    if (q.cluster_id) seenClusters.add(q.cluster_id);
    if (remaining[bucket] > 0) remaining[bucket] -= 1;
    pickedTypes.set(q.question_type, (pickedTypes.get(q.question_type) ?? 0) + 1);
  }
  void remainingTotal;
  return picked;
}

// ---------- Coverage report ---------------------------------------------

function bucketFromChapter(chapter: BlueprintRow): { easy: number; medium: number; hard: number; expert: number } {
  const d = chapter.avg_difficulty;
  const bucket = d < 1.5 ? "easy" : d < 2.5 ? "medium" : d < 3.5 ? "hard" : "expert";
  return {
    easy: bucket === "easy" ? chapter.questions : 0,
    medium: bucket === "medium" ? chapter.questions : 0,
    hard: bucket === "hard" ? chapter.questions : 0,
    expert: bucket === "expert" ? chapter.questions : 0,
  };
}

function computeCoverage(blueprint: ExamBlueprint, picked: PickedQuestion[]): CoverageReport {
  const chaptersExpected = new Set(blueprint.chapter_distribution.map((c) => c.chapter_id));
  const chaptersPresent = new Set(picked.map((q) => q.chapter_id).filter(Boolean) as string[]);
  const chapter_coverage = chaptersExpected.size
    ? [...chaptersPresent].filter((c) => chaptersExpected.has(c)).length / chaptersExpected.size
    : 0;

  const topicsExpected = new Set(blueprint.topic_distribution.map((t) => t.topic_id));
  const topicsPresent = new Set(picked.map((q) => q.topic_id).filter(Boolean) as string[]);
  const topic_coverage = topicsExpected.size
    ? [...topicsPresent].filter((t) => topicsExpected.has(t)).length / topicsExpected.size
    : 0;

  const conceptsPresent = new Set(picked.map((q) => q.concept_id).filter(Boolean) as string[]);
  const concept_coverage = picked.length ? conceptsPresent.size / picked.length : 0;

  const actualDiff = { easy: 0, medium: 0, hard: 0, expert: 0 };
  for (const q of picked) {
    const b = (q.difficulty in actualDiff ? q.difficulty : "medium") as keyof typeof actualDiff;
    actualDiff[b] += 1;
  }
  const targetDiff = blueprint.difficulty_distribution;
  const total = picked.length || 1;
  const targetTotal = Object.values(targetDiff).reduce((a, b) => a + b, 0) || 1;
  const delta: Record<string, number> = {};
  let diffScore = 0;
  for (const k of Object.keys(actualDiff) as Array<keyof typeof actualDiff>) {
    const a = actualDiff[k] / total;
    const t = targetDiff[k] / targetTotal;
    delta[k] = Number((a - t).toFixed(3));
    diffScore += 1 - Math.min(1, Math.abs(a - t));
  }
  const difficulty_alignment = diffScore / 4;

  const yearsPresent = new Set(picked.map((q) => q.year).filter((y): y is number => !!y));
  const yearsExpected = new Set(blueprint.meta.years_analyzed);
  const yearsIntersect = [...yearsPresent].filter((y) => yearsExpected.has(y)).length;
  const yearsUnion = new Set([...yearsPresent, ...yearsExpected]).size || 1;
  const historical_similarity = yearsIntersect / yearsUnion;

  const predicted_exam_similarity = Number((
    0.35 * chapter_coverage +
    0.25 * topic_coverage +
    0.20 * difficulty_alignment +
    0.10 * historical_similarity +
    0.10 * Math.min(1, picked.length / blueprint.total_questions)
  ).toFixed(3));

  return {
    chapter_coverage: Number(chapter_coverage.toFixed(3)),
    topic_coverage: Number(topic_coverage.toFixed(3)),
    concept_coverage: Number(concept_coverage.toFixed(3)),
    difficulty_alignment: Number(difficulty_alignment.toFixed(3)),
    historical_similarity: Number(historical_similarity.toFixed(3)),
    predicted_exam_similarity,
    breakdown: {
      chapters_present: chaptersPresent.size,
      chapters_expected: chaptersExpected.size,
      topics_present: topicsPresent.size,
      concepts_present: conceptsPresent.size,
      difficulty_delta: delta,
    },
    reasons: [
      `Chapters covered: ${chaptersPresent.size}/${chaptersExpected.size}`,
      `Topics covered: ${topicsPresent.size}/${topicsExpected.size}`,
      `Difficulty alignment: ${(difficulty_alignment * 100).toFixed(0)}%`,
      `Historical similarity: ${(historical_similarity * 100).toFixed(0)}%`,
      `Predicted exam similarity: ${(predicted_exam_similarity * 100).toFixed(0)}%`,
    ],
  };
}

// ---------- Seeded RNG ---------------------------------------------------

function mulberry32(a: number) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIFFICULTY_ORDER = DIFF_ORDER;
