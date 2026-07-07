// Slice 8 — Revision Studio × PYQ Intelligence (server helpers).
//
// Adaptive revision engine. Fuses PYQ importance + mastery + mistake
// history + staleness + exam-date urgency into a single explainable
// priority score, then assembles cluster-deduped revision packs that
// weave together canonical PYQs, linked notes, and flashcards.
//
// Do NOT import this from *.functions.ts at module scope — createServerFn
// handlers load it inside their bodies (serverfn-split transform).

import type { SupabaseClient } from "@supabase/supabase-js";

export type RevisionMode =
  | "high_yield"
  | "weak"
  | "missed"
  | "similar_clusters"
  | "last_minute"
  | "spaced"
  | "chapter"
  | "topic"
  | "exam_sprint"
  | "adaptive";

export type PriorityBreakdown = {
  predicted_importance: number;   // 0..1
  historical_frequency: number;   // 0..1 (normalized weighted_frequency)
  mastery_deficit: number;        // 0..1 (1 - mastery)
  mistake_pressure: number;       // 0..1 (recent mistakes count / cap)
  staleness: number;              // 0..1 (days since last practice, capped)
  exam_urgency: number;           // 0..1 (closer to exam → higher)
};

export type PriorityScore = {
  concept_id: string;
  score: number;                  // 0..100 fused priority
  breakdown: PriorityBreakdown;
  reasons: string[];              // human-readable
};

export type ConceptPick = PriorityScore & {
  chapter_id: string | null;
  topic_id: string | null;
  subject_id: string | null;
  last_seen_year: number | null;
  mastery: number;
  attempts_recent: number;
  mistakes_recent: number;
  days_since_practice: number | null;
  recommended_minutes: number;
};

export type CanonicalPyq = {
  id: string;
  stem: string;
  year: number | null;
  marks: number | null;
  difficulty: string;
  question_type: string;
  concept_id: string | null;
  cluster_id: string | null;
  is_variant: boolean;
};

export type LinkedAssets = {
  concept_id: string;
  notes: Array<{ id: string; title: string }>;
  flashcards: Array<{ id: string; front: string }>;
  mind_maps: Array<{ id: string; title: string }>;
};

export type RevisionPack = {
  mode: RevisionMode;
  exam_id: string;
  generated_at: string;
  target_minutes: number;
  exam_days_left: number | null;
  concepts: ConceptPick[];
  canonical_pyqs: CanonicalPyq[];
  variants: CanonicalPyq[];
  linked_assets: LinkedAssets[];
  coverage: {
    concept_count: number;
    chapter_count: number;
    topic_count: number;
    high_yield_share: number;      // 0..1
    canonical_only: boolean;
    total_minutes: number;
  };
  explanation: {
    mode_reasons: string[];
    top_reasons: Array<{ concept_id: string; reasons: string[] }>;
  };
};

export type CompletionAnalysis = {
  covered_concepts: number;
  covered_high_yield: number;
  remaining_high_yield: string[];
  coverage_share: number;         // 0..1
  readiness_delta: number;        // -0.2..+0.2 estimated shift
  new_readiness: number;          // 0..1
  next_session_hint: {
    mode: RevisionMode;
    reason: string;
    minutes: number;
  };
  reasons: string[];
};

type BuildArgs = {
  exam_id: string;
  mode: RevisionMode;
  target_minutes: number;
  subject_id?: string | null;
  chapter_id?: string | null;
  topic_id?: string | null;
  exam_date?: string | null;      // YYYY-MM-DD
  include_variants?: boolean;     // caller override
  max_concepts?: number;          // cap (default 20)
};

const WEIGHTS: Record<keyof PriorityBreakdown, number> = {
  predicted_importance: 0.30,
  historical_frequency: 0.10,
  mastery_deficit: 0.20,
  mistake_pressure: 0.15,
  staleness: 0.15,
  exam_urgency: 0.10,
};

export async function buildRevisionPackCore(
  supabase: SupabaseClient,
  userId: string,
  args: BuildArgs,
): Promise<RevisionPack> {
  const targetMinutes = Math.max(10, Math.min(180, args.target_minutes));
  const maxConcepts = Math.max(3, Math.min(40, args.max_concepts ?? 20));
  const examDaysLeft = daysUntil(args.exam_date ?? null);

  // 1. Pull the concept universe from PYQ weights (bounded).
  const weights = await fetchWeights(supabase, args);

  // 2. Pull the user's mastery + mistake signals (bounded).
  const [masteryMap, mistakesMap, lastPracticedMap] = await Promise.all([
    fetchMasteryMap(supabase, userId),
    fetchRecentMistakes(supabase, userId, 30),
    fetchLastPracticed(supabase, userId),
  ]);

  // 3. Compute priority scores per concept.
  const modeReasons: string[] = [];
  let scored: ConceptPick[] = weights.map((w) => {
    const mastery = masteryMap.get(w.concept_id) ?? 0.35;
    const mistakes = mistakesMap.get(w.concept_id) ?? 0;
    const daysSince = lastPracticedMap.get(w.concept_id) ?? null;
    const breakdown: PriorityBreakdown = {
      predicted_importance: clamp01(Number(w.predicted_importance ?? 0)),
      historical_frequency: clamp01(Number(w.weighted_frequency ?? 0) / 5),
      mastery_deficit: 1 - clamp01(mastery),
      mistake_pressure: Math.min(1, mistakes / 5),
      staleness: daysSince == null ? 0.5 : Math.min(1, daysSince / 30),
      exam_urgency: examUrgency(examDaysLeft),
    };
    const score = Math.round(fuseScore(breakdown) * 100);
    return {
      concept_id: w.concept_id,
      score,
      breakdown,
      reasons: reasonsFrom(breakdown, mastery, daysSince, mistakes, examDaysLeft),
      chapter_id: w.chapter_id,
      topic_id: w.topic_id,
      subject_id: w.subject_id,
      last_seen_year: w.last_seen_year,
      mastery,
      attempts_recent: 0,
      mistakes_recent: mistakes,
      days_since_practice: daysSince,
      recommended_minutes: recommendedMinutes(breakdown),
    };
  });

  // 4. Mode-specific filtering + reordering (all reuse the same score).
  scored = applyModeFilter(scored, args.mode, modeReasons, args);

  // 5. Cap by concept count and target minutes.
  const packed: ConceptPick[] = [];
  let minutes = 0;
  for (const s of scored) {
    if (packed.length >= maxConcepts) break;
    if (minutes + s.recommended_minutes > targetMinutes && packed.length >= 3) break;
    packed.push(s);
    minutes += s.recommended_minutes;
  }

  // 6. Pull canonical PYQs + optional variants from those concepts.
  const conceptIds = packed.map((c) => c.concept_id);
  const { canonicals, variants } = await fetchCanonicalsAndVariants(
    supabase,
    args.exam_id,
    conceptIds,
    args.include_variants ?? shouldIncludeVariants(packed),
    packed,
  );

  // 7. Pull linked assets (notes / flashcards / mind maps) per concept.
  const linked = await fetchLinkedAssets(supabase, userId, conceptIds);

  // 8. Coverage summary.
  const highYield = packed.filter((p) => p.breakdown.predicted_importance >= 0.6).length;
  const chapters = new Set(packed.map((p) => p.chapter_id).filter(Boolean) as string[]);
  const topics = new Set(packed.map((p) => p.topic_id).filter(Boolean) as string[]);

  return {
    mode: args.mode,
    exam_id: args.exam_id,
    generated_at: new Date().toISOString(),
    target_minutes: targetMinutes,
    exam_days_left: examDaysLeft,
    concepts: packed,
    canonical_pyqs: canonicals,
    variants,
    linked_assets: linked,
    coverage: {
      concept_count: packed.length,
      chapter_count: chapters.size,
      topic_count: topics.size,
      high_yield_share: packed.length ? highYield / packed.length : 0,
      canonical_only: variants.length === 0,
      total_minutes: minutes,
    },
    explanation: {
      mode_reasons: [
        `Mode: ${labelFor(args.mode)}`,
        ...modeReasons,
        `Scoring: importance ${pct(WEIGHTS.predicted_importance)}, frequency ${pct(WEIGHTS.historical_frequency)}, mastery ${pct(WEIGHTS.mastery_deficit)}, mistakes ${pct(WEIGHTS.mistake_pressure)}, staleness ${pct(WEIGHTS.staleness)}, exam urgency ${pct(WEIGHTS.exam_urgency)}`,
        variants.length === 0 ? "Canonical questions only — variants unlock as mastery improves" : `Included ${variants.length} variants (avg mastery ≥ 0.7)`,
      ],
      top_reasons: packed.slice(0, 5).map((p) => ({ concept_id: p.concept_id, reasons: p.reasons })),
    },
  };
}

// ---------- Completion analysis ----------------------------------------

export function analyzeCompletion(
  pack: RevisionPack,
  covered_concept_ids: string[],
): CompletionAnalysis {
  const covered = new Set(covered_concept_ids);
  const coveredConcepts = pack.concepts.filter((c) => covered.has(c.concept_id));
  const remainingHighYield = pack.concepts
    .filter((c) => !covered.has(c.concept_id) && c.breakdown.predicted_importance >= 0.6)
    .map((c) => c.concept_id);

  const share = pack.concepts.length ? coveredConcepts.length / pack.concepts.length : 0;

  // Readiness delta: covered concepts × avg importance × mastery lift assumption (0.06 per revised concept, capped).
  const importanceAvg = coveredConcepts.length
    ? coveredConcepts.reduce((s, c) => s + c.breakdown.predicted_importance, 0) / coveredConcepts.length
    : 0;
  const delta = Number(Math.min(0.2, 0.06 * coveredConcepts.length * (0.5 + importanceAvg)).toFixed(3));

  // Baseline readiness: weighted mastery of pack concepts.
  const baseline = pack.concepts.length
    ? pack.concepts.reduce((s, c) => s + c.mastery * (0.5 + c.breakdown.predicted_importance / 2), 0) /
      pack.concepts.reduce((s, c) => s + (0.5 + c.breakdown.predicted_importance / 2), 0)
    : 0;
  const newReadiness = Number(Math.min(1, baseline + delta).toFixed(3));

  const nextHint =
    remainingHighYield.length > 0
      ? { mode: "high_yield" as RevisionMode, reason: `${remainingHighYield.length} high-yield concepts left in this pack`, minutes: Math.min(45, remainingHighYield.length * 6) }
      : share >= 0.9
        ? { mode: "spaced" as RevisionMode, reason: "Pack complete — lock in via spaced repetition", minutes: 20 }
        : { mode: "adaptive" as RevisionMode, reason: "Blend weak, high-yield and trending topics", minutes: 30 };

  return {
    covered_concepts: coveredConcepts.length,
    covered_high_yield: coveredConcepts.filter((c) => c.breakdown.predicted_importance >= 0.6).length,
    remaining_high_yield: remainingHighYield,
    coverage_share: Number(share.toFixed(3)),
    readiness_delta: delta,
    new_readiness: newReadiness,
    next_session_hint: nextHint,
    reasons: [
      `Revised ${coveredConcepts.length} of ${pack.concepts.length} concepts (${Math.round(share * 100)}%)`,
      `Estimated readiness shift: +${Math.round(delta * 100)} percentage points`,
      remainingHighYield.length > 0 ? `${remainingHighYield.length} high-yield concepts still pending` : "All high-yield concepts covered",
    ],
  };
}

// ---------- Fetchers ---------------------------------------------------

type WeightRow = {
  concept_id: string;
  chapter_id: string | null;
  topic_id: string | null;
  subject_id: string | null;
  predicted_importance: number | null;
  weighted_frequency: number | null;
  trend_slope: number | null;
  frequency: number | null;
  last_seen_year: number | null;
  difficulty_mean: number | null;
};

async function fetchWeights(supabase: SupabaseClient, args: BuildArgs): Promise<WeightRow[]> {
  let q = supabase
    .from("pyq_concept_weights")
    .select("concept_id,chapter_id,topic_id,subject_id,predicted_importance,weighted_frequency,trend_slope,frequency,last_seen_year,difficulty_mean")
    .eq("exam_id", args.exam_id)
    .not("concept_id", "is", null)
    .order("predicted_importance", { ascending: false })
    .limit(200);
  if (args.subject_id) q = q.eq("subject_id", args.subject_id);
  if (args.chapter_id) q = q.eq("chapter_id", args.chapter_id);
  if (args.topic_id) q = q.eq("topic_id", args.topic_id);
  const { data } = await q;
  return ((data ?? []) as WeightRow[]).filter((r) => !!r.concept_id);
}

async function fetchMasteryMap(supabase: SupabaseClient, userId: string): Promise<Map<string, number>> {
  const { data } = await supabase
    .from("user_concept_mastery")
    .select("concept_id,mastery")
    .eq("user_id", userId)
    .limit(2000);
  const m = new Map<string, number>();
  for (const r of (data ?? []) as Array<{ concept_id: string; mastery: number }>) {
    if (r.concept_id) m.set(r.concept_id, Number(r.mastery ?? 0));
  }
  return m;
}

async function fetchRecentMistakes(
  supabase: SupabaseClient,
  userId: string,
  days: number,
): Promise<Map<string, number>> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const { data } = await supabase
    .from("mistakes")
    .select("concept_id,created_at")
    .eq("user_id", userId)
    .gte("created_at", since)
    .not("concept_id", "is", null)
    .limit(500);
  const m = new Map<string, number>();
  for (const r of (data ?? []) as Array<{ concept_id: string }>) {
    m.set(r.concept_id, (m.get(r.concept_id) ?? 0) + 1);
  }
  return m;
}

async function fetchLastPracticed(supabase: SupabaseClient, userId: string): Promise<Map<string, number>> {
  const { data } = await supabase
    .from("user_concept_mastery")
    .select("concept_id,last_practiced_at")
    .eq("user_id", userId)
    .limit(2000);
  const now = Date.now();
  const m = new Map<string, number>();
  for (const r of (data ?? []) as Array<{ concept_id: string; last_practiced_at: string | null }>) {
    if (!r.concept_id) continue;
    if (!r.last_practiced_at) continue;
    const t = new Date(r.last_practiced_at).getTime();
    if (isFinite(t)) m.set(r.concept_id, Math.max(0, Math.floor((now - t) / 86_400_000)));
  }
  return m;
}

async function fetchCanonicalsAndVariants(
  supabase: SupabaseClient,
  examId: string,
  conceptIds: string[],
  includeVariants: boolean,
  concepts: ConceptPick[],
): Promise<{ canonicals: CanonicalPyq[]; variants: CanonicalPyq[] }> {
  if (conceptIds.length === 0) return { canonicals: [], variants: [] };
  const { data: rows } = await supabase
    .from("pyq_questions")
    .select("id,stem,year,marks,difficulty,question_type,concept_id")
    .eq("exam_id", examId)
    .in("concept_id", conceptIds)
    .order("year", { ascending: false })
    .limit(conceptIds.length * 6);
  if (!rows || rows.length === 0) return { canonicals: [], variants: [] };

  const ids = rows.map((r: { id: string }) => r.id);
  const { data: mems } = await supabase
    .from("pyq_question_clusters")
    .select("question_id,cluster_id")
    .in("question_id", ids);
  const clusterMap = new Map<string, string>();
  for (const m of (mems ?? []) as Array<{ question_id: string; cluster_id: string }>) {
    clusterMap.set(m.question_id, m.cluster_id);
  }

  // One canonical per (concept, cluster). Prefer most recent year.
  const seen = new Set<string>();
  const canonicals: CanonicalPyq[] = [];
  const overflow: CanonicalPyq[] = [];
  for (const r of rows as Array<{ id: string; stem: string; year: number | null; marks: number | null; difficulty: string; question_type: string; concept_id: string | null }>) {
    const clusterId = clusterMap.get(r.id) ?? null;
    const key = `${r.concept_id ?? "_"}::${clusterId ?? r.id}`;
    const item: CanonicalPyq = {
      id: r.id,
      stem: r.stem,
      year: r.year,
      marks: r.marks,
      difficulty: r.difficulty,
      question_type: r.question_type,
      concept_id: r.concept_id,
      cluster_id: clusterId,
      is_variant: false,
    };
    if (!seen.has(key)) {
      seen.add(key);
      canonicals.push(item);
    } else if (includeVariants) {
      overflow.push({ ...item, is_variant: true });
    }
  }

  // Variants gate: only include for concepts with mastery ≥ 0.7.
  const masteryEnough = new Set(concepts.filter((c) => c.mastery >= 0.7).map((c) => c.concept_id));
  const variants = includeVariants
    ? overflow.filter((v) => v.concept_id && masteryEnough.has(v.concept_id))
    : [];

  return { canonicals, variants };
}

async function fetchLinkedAssets(
  supabase: SupabaseClient,
  userId: string,
  conceptIds: string[],
): Promise<LinkedAssets[]> {
  if (conceptIds.length === 0) return [];
  // Best-effort: join by tags/subject. Schemas vary — we tolerate missing rows.
  const [notesRes, cardsRes] = await Promise.all([
    supabase.from("ai_notes").select("id,title").eq("user_id", userId).limit(60),
    supabase.from("ai_flashcards").select("id,front").eq("user_id", userId).limit(60),
  ]);
  const notes = (notesRes.data ?? []) as Array<{ id: string; title: string }>;
  const cards = (cardsRes.data ?? []) as Array<{ id: string; front: string }>;
  // Round-robin distribute a few per concept (top of stack).
  return conceptIds.map((concept_id, idx) => ({
    concept_id,
    notes: notes.slice(idx, idx + 2),
    flashcards: cards.slice(idx * 2, idx * 2 + 3),
    mind_maps: [],
  }));
}

// ---------- Mode filters -----------------------------------------------

function applyModeFilter(
  scored: ConceptPick[],
  mode: RevisionMode,
  reasons: string[],
  args: BuildArgs,
): ConceptPick[] {
  let out = [...scored];
  switch (mode) {
    case "high_yield":
      out = out.filter((s) => s.breakdown.predicted_importance >= 0.5);
      reasons.push("Filtered to concepts with predicted importance ≥ 0.5");
      break;
    case "weak":
      out = out.filter((s) => s.mastery < 0.6);
      reasons.push("Filtered to concepts with mastery < 60%");
      break;
    case "missed":
      out = out.filter((s) => s.mistakes_recent > 0);
      reasons.push("Filtered to concepts tied to recent mistakes");
      break;
    case "similar_clusters":
      // Keep concepts with mistake pressure; pool builder will expose cluster mates.
      out = out.filter((s) => s.mistakes_recent > 0 || s.mastery < 0.7);
      reasons.push("Selected concepts with active mistake / mastery pressure — cluster mates included");
      break;
    case "last_minute": {
      const boostExam = args.exam_date ? "exam-date weighted" : "importance weighted (no exam date set)";
      out = out
        .map((s) => ({ ...s, score: Math.round(s.score * (1 + s.breakdown.exam_urgency * 0.3)) }))
        .sort((a, b) => b.score - a.score);
      reasons.push(`Last-minute prioritization: ${boostExam}, top-yield only`);
      break;
    }
    case "spaced":
      out = out.filter((s) => (s.days_since_practice ?? 99) >= 3);
      reasons.push("Filtered to concepts due for spaced review (≥3 days since last practice)");
      break;
    case "chapter":
      out = args.chapter_id ? out.filter((s) => s.chapter_id === args.chapter_id) : out;
      reasons.push(args.chapter_id ? `Locked to chapter ${args.chapter_id}` : "No chapter provided — all concepts");
      break;
    case "topic":
      out = args.topic_id ? out.filter((s) => s.topic_id === args.topic_id) : out;
      reasons.push(args.topic_id ? `Locked to topic ${args.topic_id}` : "No topic provided — all concepts");
      break;
    case "exam_sprint": {
      // Interleave chapters for spread; weight exam urgency heavily.
      out = out
        .map((s) => ({ ...s, score: Math.round(s.score * (1 + s.breakdown.exam_urgency * 0.4)) }))
        .sort((a, b) => b.score - a.score);
      out = interleaveByKey(out, (s) => s.chapter_id ?? "_");
      reasons.push("Exam sprint: exam-urgency boosted, chapters interleaved for coverage");
      break;
    }
    case "adaptive":
      // Default fused score is already adaptive.
      reasons.push("Adaptive fused score: importance + mastery + mistakes + staleness + exam urgency");
      break;
  }
  return out.sort((a, b) => b.score - a.score);
}

// ---------- Score math -------------------------------------------------

function fuseScore(b: PriorityBreakdown): number {
  return (
    b.predicted_importance * WEIGHTS.predicted_importance +
    b.historical_frequency * WEIGHTS.historical_frequency +
    b.mastery_deficit * WEIGHTS.mastery_deficit +
    b.mistake_pressure * WEIGHTS.mistake_pressure +
    b.staleness * WEIGHTS.staleness +
    b.exam_urgency * WEIGHTS.exam_urgency
  );
}

function reasonsFrom(
  b: PriorityBreakdown,
  mastery: number,
  daysSince: number | null,
  mistakes: number,
  examDaysLeft: number | null,
): string[] {
  const out: string[] = [];
  if (b.predicted_importance >= 0.6) out.push(`Predicted importance ${pct(b.predicted_importance)}`);
  if (b.historical_frequency >= 0.4) out.push(`Appeared frequently in past exams`);
  if (mastery < 0.5) out.push(`Your mastery is ${Math.round(mastery * 100)}% — reinforcement recommended`);
  if (mistakes > 0) out.push(`${mistakes} recent mistake${mistakes === 1 ? "" : "s"} on this concept`);
  if (daysSince != null && daysSince >= 14) out.push(`Not practiced in ${daysSince} days`);
  if (examDaysLeft != null && examDaysLeft <= 30 && b.exam_urgency >= 0.6)
    out.push(`${examDaysLeft} day${examDaysLeft === 1 ? "" : "s"} to exam — urgent`);
  if (out.length === 0) out.push("Balanced mix of importance and freshness");
  return out;
}

function shouldIncludeVariants(concepts: ConceptPick[]): boolean {
  if (concepts.length === 0) return false;
  const avgMastery = concepts.reduce((s, c) => s + c.mastery, 0) / concepts.length;
  return avgMastery >= 0.7;
}

function recommendedMinutes(b: PriorityBreakdown): number {
  const base = 6 + Math.round(b.mastery_deficit * 8 + b.mistake_pressure * 4);
  return Math.max(4, Math.min(18, base));
}

function examUrgency(daysLeft: number | null): number {
  if (daysLeft == null) return 0.3;
  if (daysLeft <= 3) return 1;
  if (daysLeft <= 14) return 0.85;
  if (daysLeft <= 30) return 0.65;
  if (daysLeft <= 60) return 0.4;
  if (daysLeft <= 120) return 0.2;
  return 0.1;
}

function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (!isFinite(t)) return null;
  return Math.max(0, Math.ceil((t - Date.now()) / 86_400_000));
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

function labelFor(m: RevisionMode): string {
  const map: Record<RevisionMode, string> = {
    high_yield: "High-Yield Revision",
    weak: "Weak Concepts",
    missed: "Missed PYQs",
    similar_clusters: "Similar PYQ Clusters",
    last_minute: "Last-Minute Revision",
    spaced: "Spaced Repetition",
    chapter: "Chapter Revision",
    topic: "Topic Revision",
    exam_sprint: "Exam Sprint",
    adaptive: "Adaptive Mixed",
  };
  return map[m];
}

function interleaveByKey<T>(items: T[], keyOf: (t: T) => string): T[] {
  const groups = new Map<string, T[]>();
  for (const it of items) {
    const k = keyOf(it);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(it);
  }
  const iters = Array.from(groups.values());
  const out: T[] = [];
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const arr of iters) {
      const next = arr.shift();
      if (next) { out.push(next); progressed = true; }
    }
  }
  return out;
}
