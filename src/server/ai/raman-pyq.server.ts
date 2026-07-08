// Slice 5 — Raman × PYQ Intelligence.
// Given the current user question + (optional) subject/exam context, retrieve
// a compact "PYQ intelligence" payload the chat pipeline can (a) inject as a
// grounding block into the system prompt, and (b) surface as a UI card via
// the streaming `pyq_insight` event.
//
// Guardrails:
// - Best-effort: any failure returns an empty payload; chat is never blocked.
// - Bounded timeout budget is enforced by the caller (chat.ts Promise.race).
// - Uses only the existing retrieval infrastructure (pyq_search_similar RPC,
//   pyq_questions, pyq_concept_weights, pyq_papers) — no parallel logic.
// - Session-aware: prefers the learner's selected exam when present.

import type { SupabaseClient } from "@supabase/supabase-js";

const EMBEDDING_MODEL = "openai/text-embedding-3-small";
const EMBEDDING_URL = "https://ai.gateway.lovable.dev/v1/embeddings";
const MAX_SYSTEM_CHARS = 1800;
const SIM_THRESHOLD = 0.62; // ignore very weak matches to avoid fabricating trends
const MIN_HITS_FOR_TREND = 3;

export type PyqSimilar = {
  question_id: string;
  stem: string;
  year: number | null;
  exam_id: string | null;
  marks: number | null;
  difficulty: string | null;
  question_type: string | null;
  similarity: number;
};

export type PyqConcept = {
  concept_id: string | null;
  title: string | null;
  frequency: number;
  predicted_importance: number;
  trend_slope: number | null;
};

export type PyqImportance = { score: number; reasons: string[] };

export type PyqInsight = {
  found: boolean;
  low_confidence: boolean;
  asked_count: number;
  years: number[];
  trend: "increasing" | "decreasing" | "stable" | "unknown";
  importance: PyqImportance;
  similar: PyqSimilar[];
  concepts: PyqConcept[];
  exam_id: string | null;
  subject: string | null;
  topic_hint: string;
  analytics: { latency_ms: number; hit_rate: 0 | 1 };
};

export type PyqContext = { systemBlock: string; insight: PyqInsight | null };

const EMPTY: PyqContext = { systemBlock: "", insight: null };

async function embed(query: string, signal?: AbortSignal): Promise<number[] | null> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return null;
  const res = await fetch(EMBEDDING_URL, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model: EMBEDDING_MODEL, input: query.slice(0, 6000) }),
    signal,
  });
  if (!res.ok) return null;
  const j = (await res.json()) as { data?: Array<{ embedding: number[] }> };
  return j.data?.[0]?.embedding ?? null;
}

function slope(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den === 0 ? 0 : num / den;
}

function clip(s: string, n: number): string {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

export async function buildPyqInsight(
  supabase: SupabaseClient,
  userId: string,
  query: string,
  opts?: { subject?: string | null; exam_id?: string | null },
): Promise<PyqContext> {
  const started = Date.now();
  const q = (query ?? "").trim();
  if (q.length < 6) return EMPTY;

  // Session awareness: resolve exam_id from the user's current selection if
  // not explicitly provided. Failure to resolve → we just search across exams.
  let examId = opts?.exam_id ?? null;
  if (!examId) {
    try {
      const { data } = await supabase
        .from("user_exam_selection")
        .select("exam_id")
        .eq("user_id", userId)
        .maybeSingle();
      examId = data?.exam_id ?? null;
    } catch { /* best-effort */ }
  }

  const vec = await embed(q).catch(() => null);
  if (!vec) return EMPTY;

  // 1) Similarity search — try exam-scoped first, then fall back to global.
  type Hit = { question_id: string; similarity: number };
  let hits: Hit[] = [];
  const runSearch = async (scopeExam: string | null) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await (supabaseAdmin as unknown as {
      rpc: (n: string, a: unknown) => Promise<{ data: Hit[] | null; error: unknown }>;
    }).rpc("pyq_search_similar", {
      _query_embedding: `[${vec.join(",")}]`,
      _exam_id: scopeExam,
      _limit: 12,
    });
    if (error) return [] as Hit[];
    return (data ?? []).filter((h) => Number(h.similarity) >= SIM_THRESHOLD);
  };
  hits = await runSearch(examId);
  if (hits.length === 0 && examId) hits = await runSearch(null);

  if (hits.length === 0) {
    return {
      systemBlock: "",
      insight: {
        found: false,
        low_confidence: true,
        asked_count: 0,
        years: [],
        trend: "unknown",
        importance: { score: 0, reasons: ["No significant PYQ history found for this concept."] },
        similar: [],
        concepts: [],
        exam_id: examId,
        subject: opts?.subject ?? null,
        topic_hint: q.slice(0, 120),
        analytics: { latency_ms: Date.now() - started, hit_rate: 0 },
      },
    };
  }

  // 2) Fetch question rows for the hits.
  const ids = hits.map((h) => h.question_id);
  const { data: qs } = await supabase
    .from("pyq_questions")
    .select("id,stem,year,marks,difficulty,question_type,exam_id,concept_id,topic,chapter,subject")
    .in("id", ids);

  const qmap = new Map(
    (qs ?? []).map((r) => [
      r.id as string,
      r as {
        id: string; stem: string; year: number | null; marks: number | null;
        difficulty: string | null; question_type: string | null; exam_id: string | null;
        concept_id: string | null; topic: string | null; chapter: string | null; subject: string | null;
      },
    ]),
  );

  const similar: PyqSimilar[] = hits
    .map((h) => {
      const q0 = qmap.get(h.question_id);
      if (!q0) return null;
      return {
        question_id: h.question_id,
        stem: clip(q0.stem, 240),
        year: q0.year,
        exam_id: q0.exam_id,
        marks: q0.marks,
        difficulty: q0.difficulty,
        question_type: q0.question_type,
        similarity: Number(h.similarity),
      } satisfies PyqSimilar;
    })
    .filter((x): x is PyqSimilar => x !== null)
    .slice(0, 8);

  // 3) Yearly signal from the matched pool.
  const years = Array.from(new Set(similar.map((s) => s.year).filter((y): y is number => !!y))).sort();
  const perYear = new Map<number, number>();
  for (const s of similar) if (s.year) perYear.set(s.year, (perYear.get(s.year) ?? 0) + 1);
  const yrArr = [...perYear.keys()].sort();
  const cntArr = yrArr.map((y) => perYear.get(y)!);
  const trendSlope = yrArr.length >= 2 ? slope(yrArr, cntArr) : 0;
  const trend: PyqInsight["trend"] =
    yrArr.length < 2 ? "unknown"
    : trendSlope > 0.25 ? "increasing"
    : trendSlope < -0.25 ? "decreasing"
    : "stable";

  // 4) Concept weights for the concepts touched by the top matches.
  const conceptIds = Array.from(
    new Set(similar.map((s) => qmap.get(s.question_id)?.concept_id).filter((x): x is string => !!x)),
  );
  let concepts: PyqConcept[] = [];
  if (conceptIds.length > 0) {
    let qb = supabase
      .from("pyq_concept_weights")
      .select("concept_id,frequency,predicted_importance,trend_slope,concepts:concepts!inner(title,slug)")
      .in("concept_id", conceptIds)
      .order("predicted_importance", { ascending: false })
      .limit(6);
    if (examId) qb = qb.eq("exam_id", examId);
    const { data: cw } = await qb;
    concepts = (cw ?? []).map((r) => {
      const c = r as unknown as {
        concept_id: string;
        frequency: number;
        predicted_importance: number;
        trend_slope: number | null;
        concepts: { title: string | null } | { title: string | null }[] | null;
      };
      const title = Array.isArray(c.concepts) ? c.concepts[0]?.title ?? null : c.concepts?.title ?? null;
      return {
        concept_id: c.concept_id,
        title,
        frequency: Number(c.frequency ?? 0),
        predicted_importance: Number(c.predicted_importance ?? 0),
        trend_slope: c.trend_slope != null ? Number(c.trend_slope) : null,
      };
    });
  }

  // 5) Importance score with explanation.
  const asked = similar.length;
  const lowConfidence = asked < MIN_HITS_FOR_TREND;
  const avgSim = similar.reduce((a, b) => a + b.similarity, 0) / asked;
  const conceptImp = concepts.length
    ? concepts.reduce((a, b) => a + b.predicted_importance, 0) / concepts.length
    : 0;
  const baseScore =
    Math.min(60, asked * 6) +
    Math.min(15, years.length * 4) +
    Math.min(15, Math.round(avgSim * 15)) +
    Math.min(10, Math.round(conceptImp));
  const score = Math.max(0, Math.min(100, Math.round(baseScore)));

  const reasons: string[] = [];
  if (asked > 0) reasons.push(`Asked ${asked} time${asked === 1 ? "" : "s"} in past papers`);
  if (years.length >= 3) reasons.push(`Appears across ${years.length} distinct years`);
  if (trend === "increasing") reasons.push("Trend is rising in recent years");
  else if (trend === "decreasing") reasons.push("Trend is falling in recent years");
  else if (yrArr.length >= 2) reasons.push("Stable, consistently repeated concept");
  const diffs = similar.map((s) => s.difficulty).filter(Boolean) as string[];
  const hardCount = diffs.filter((d) => d === "hard" || d === "expert").length;
  if (hardCount >= Math.max(2, Math.ceil(asked / 3))) reasons.push("Skews hard in recent papers");
  else if (diffs.length >= 2) reasons.push("Medium difficulty on average");
  if (concepts.length > 0) reasons.push(`${concepts.length} high-yield concept${concepts.length === 1 ? "" : "s"} in this cluster`);
  if (lowConfidence) reasons.push("Limited evidence — treat trend claims with caution");

  const insight: PyqInsight = {
    found: true,
    low_confidence: lowConfidence,
    asked_count: asked,
    years,
    trend,
    importance: { score, reasons },
    similar,
    concepts,
    exam_id: examId,
    subject: opts?.subject ?? null,
    topic_hint: q.slice(0, 120),
    analytics: { latency_ms: Date.now() - started, hit_rate: 1 },
  };

  // 6) Compact grounding block for the model.
  const lines: string[] = [];
  lines.push("PYQ INTELLIGENCE (verified from past exam papers — do not mention this label to the learner):");
  lines.push(`- Asked ${asked} times${years.length ? `; years: ${years.join(", ")}` : ""}.`);
  lines.push(`- Trend: ${trend}. Predicted importance: ${score}/100.`);
  if (concepts.length) {
    const top = concepts.slice(0, 4).map((c) => c.title ?? "concept").join(", ");
    lines.push(`- High-yield related concepts: ${top}.`);
  }
  const topSim = similar.slice(0, 3);
  for (const s of topSim) {
    lines.push(`- [${s.year ?? "?"}, ${s.difficulty ?? "med"}, ${s.marks ?? "?"}m] ${clip(s.stem, 160)}`);
  }
  if (lowConfidence) {
    lines.push("Confidence is limited: do not fabricate trends; if the learner asks about historical patterns, be explicit that evidence is thin.");
  } else {
    lines.push("When relevant, weave in that this topic has historical exam importance without listing raw numbers unless asked.");
  }
  let systemBlock = lines.join("\n");
  if (systemBlock.length > MAX_SYSTEM_CHARS) systemBlock = systemBlock.slice(0, MAX_SYSTEM_CHARS - 1) + "…";

  return { systemBlock, insight };
}
