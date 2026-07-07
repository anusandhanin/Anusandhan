// PYQ Intelligence — server-only helpers.
//
// Do NOT import this from *.functions.ts at module scope; import it inside
// handler bodies (the tss-serverfn-split transform strips only handler
// bodies, so top-level imports of `.server.ts` files ship to the client).
// Loaded inside each createServerFn handler via dynamic import.

const EMBEDDING_MODEL = "openai/text-embedding-3-small"; // matches pyq_embeddings (1536 dim)
const EMBEDDING_URL = "https://ai.gateway.lovable.dev/v1/embeddings";

export async function embedQuery(text: string): Promise<number[]> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");
  const res = await fetch(EMBEDDING_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model: EMBEDDING_MODEL, input: text.slice(0, 6000) }),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`Embedding gateway ${res.status}: ${t.slice(0, 300)}`);
  }
  const json = (await res.json()) as { data: Array<{ embedding: number[] }> };
  return json.data[0].embedding;
}

export function toVectorLiteral(v: number[]): string {
  return `[${v.join(",")}]`;
}

// ---------- Filters --------------------------------------------------------

export type PyqFilter = {
  exam_id?: string;
  board?: string;
  university?: string;
  subject_id?: string;
  chapter_id?: string;
  topic_id?: string;
  concept_id?: string;
  year?: number;
  year_from?: number;
  year_to?: number;
  session?: string; // maps to pyq_papers.shift
  language?: string; // maps to pyq_papers.language
  difficulty?: "easy" | "medium" | "hard" | "expert";
  marks_min?: number;
  marks_max?: number;
  question_type?: string;
};

/**
 * Apply filters to a supabase query builder targeting pyq_questions.
 * Filters that require a paper join (language, session, board, university)
 * are applied inline; the caller must select `pyq_papers!inner(...)` fields
 * when those filters are provided.
 */
export function applyPyqFilters(query: any, f: PyqFilter, opts: { paperJoined?: boolean } = {}) {
  if (f.exam_id) query = query.eq("exam_id", f.exam_id);
  if (f.subject_id) query = query.eq("subject_id", f.subject_id);
  if (f.chapter_id) query = query.eq("chapter_id", f.chapter_id);
  if (f.topic_id) query = query.eq("topic_id", f.topic_id);
  if (f.concept_id) query = query.eq("concept_id", f.concept_id);
  if (typeof f.year === "number") query = query.eq("year", f.year);
  if (typeof f.year_from === "number") query = query.gte("year", f.year_from);
  if (typeof f.year_to === "number") query = query.lte("year", f.year_to);
  if (f.difficulty) query = query.eq("difficulty", f.difficulty);
  if (f.question_type) query = query.eq("question_type", f.question_type);
  if (typeof f.marks_min === "number") query = query.gte("marks", f.marks_min);
  if (typeof f.marks_max === "number") query = query.lte("marks", f.marks_max);
  if (opts.paperJoined) {
    if (f.language) query = query.eq("pyq_papers.language", f.language);
    if (f.session) query = query.eq("pyq_papers.shift", f.session);
    if (f.board) query = query.eq("pyq_papers.metadata->>board", f.board);
    if (f.university) query = query.eq("pyq_papers.metadata->>university", f.university);
  }
  return query;
}

export function needsPaperJoin(f: PyqFilter): boolean {
  return Boolean(f.language || f.session || f.board || f.university);
}

// ---------- Explainability ------------------------------------------------

export type Explanation = { score: number; reasons: string[] };

export function explainConceptImportance(row: {
  frequency: number | null;
  weighted_frequency: number | null;
  trend_slope: number | null;
  last_seen_year: number | null;
  difficulty_mean: number | null;
  predicted_importance: number | null;
}, yearsSpan: number | null = null): Explanation {
  const reasons: string[] = [];
  const freq = row.frequency ?? 0;
  const wf = Number(row.weighted_frequency ?? 0);
  const slope = Number(row.trend_slope ?? 0);
  const diff = Number(row.difficulty_mean ?? 0);

  if (freq > 0) {
    reasons.push(`Asked ${freq} time${freq === 1 ? "" : "s"} in past papers`);
  }
  if (yearsSpan && yearsSpan >= 3) {
    reasons.push(`Recurred across ${yearsSpan} distinct years`);
  }
  if (slope > 0.15) reasons.push("Topic frequency trending upward");
  else if (slope < -0.15) reasons.push("Topic frequency trending downward");
  else if (freq > 2) reasons.push("Stable, consistently repeated concept");

  if (diff >= 2.8) reasons.push("Skewed hard in recent papers");
  else if (diff <= 1.4) reasons.push("Consistently easy — low-risk marks");
  else reasons.push("Medium difficulty on average");

  if (row.last_seen_year) reasons.push(`Last seen in ${row.last_seen_year}`);

  const score = Math.round(Math.min(100, Math.max(0, (Number(row.predicted_importance ?? 0)) * 10)));
  return { score, reasons };
}

// ---------- History summary ----------------------------------------------

export type HistoryPoint = {
  year: number;
  count: number;
  avg_difficulty: number | null;
  avg_marks: number | null;
};

export type HistorySummary = {
  yearly: HistoryPoint[];
  first_year: number | null;
  last_year: number | null;
  total_questions: number;
  distinct_years: number;
  recurrence_rate: number; // distinct_years / span
  difficulty_drift: number | null; // slope
  marks_trend: number | null; // slope
};

function slope(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 2) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den === 0 ? 0 : num / den;
}

export function summarizeHistory(points: HistoryPoint[]): HistorySummary {
  const sorted = [...points].sort((a, b) => a.year - b.year);
  const total = sorted.reduce((s, p) => s + p.count, 0);
  const first = sorted[0]?.year ?? null;
  const last = sorted[sorted.length - 1]?.year ?? null;
  const distinct = new Set(sorted.map((p) => p.year)).size;
  const span = first && last ? last - first + 1 : 0;
  const recurrence = span > 0 ? distinct / span : 0;
  const xs = sorted.map((p) => p.year);
  const diffDrift = slope(xs, sorted.map((p) => Number(p.avg_difficulty ?? 0)));
  const marksTrend = slope(xs, sorted.map((p) => Number(p.avg_marks ?? 0)));
  return {
    yearly: sorted,
    first_year: first,
    last_year: last,
    total_questions: total,
    distinct_years: distinct,
    recurrence_rate: Number(recurrence.toFixed(3)),
    difficulty_drift: diffDrift,
    marks_trend: marksTrend,
  };
}
