// Slice 10 — PYQ Intelligence Operations (server helpers).
//
// Heavy admin-only aggregations for the /admin/pyq-ops dashboard.
// All functions expect an authenticated Supabase client (RLS enforced
// on the caller side by `requireSupabaseAuth` + role gate in the
// *.functions.ts wrapper). Do NOT import from *.functions.ts at
// module scope — createServerFn handlers load this inside their bodies.

import type { SupabaseClient } from "@supabase/supabase-js";

// ---------- Coverage ----------------------------------------------------

export type CoverageStats = {
  total_pyqs: number;
  embedded: number;
  embedded_pct: number;
  clustered: number;
  clustered_pct: number;
  weighted_concepts: number;
  reviewed: number;
  reviewed_pct: number;
  published: number;
  published_pct: number;
  exams: number;
  subjects: number;
  chapters: number;
  topics: number;
};

async function countOf(builder: any): Promise<number> {
  const { count } = await builder;
  return count ?? 0;
}

export async function coverageStats(supabase: SupabaseClient, examId: string | null): Promise<CoverageStats> {
  const scoped = (col = "id") => {
    const b = supabase.from("pyq_questions").select(col, { count: "exact", head: true });
    return examId ? b.eq("exam_id", examId) : b;
  };

  const [total, embedded, clustered, weighted, reviewed, published, exams, subjects, chapters, topics] = await Promise.all([
    countOf(scoped()),
    countOf(supabase.from("pyq_embeddings").select("question_id", { count: "exact", head: true })),
    countOf(supabase.from("pyq_question_clusters").select("question_id", { count: "exact", head: true })),
    countOf(examId
      ? supabase.from("pyq_concept_weights").select("concept_id", { count: "exact", head: true }).eq("exam_id", examId)
      : supabase.from("pyq_concept_weights").select("concept_id", { count: "exact", head: true })),
    countOf(scoped().not("explanation", "is", null)),
    countOf(scoped().eq("is_ai_generated", false)),
    countOf(supabase.from("pyq_papers").select("exam_id", { count: "exact", head: true })),
    countOf(supabase.from("exam_subjects").select("id", { count: "exact", head: true })),
    countOf(supabase.from("exam_chapters").select("id", { count: "exact", head: true })),
    countOf(supabase.from("exam_topics").select("id", { count: "exact", head: true })),
  ]);

  const pct = (a: number, b: number) => (b > 0 ? Number(((a / b) * 100).toFixed(1)) : 0);
  return {
    total_pyqs: total,
    embedded, embedded_pct: pct(embedded, total),
    clustered, clustered_pct: pct(clustered, total),
    weighted_concepts: weighted,
    reviewed, reviewed_pct: pct(reviewed, total),
    published, published_pct: pct(published, total),
    exams, subjects, chapters, topics,
  };
}

// ---------- Intelligence dashboard --------------------------------------

export type ConceptSignal = {
  concept_id: string;
  chapter_id: string | null;
  predicted_importance: number;
  weighted_frequency: number;
  trend_slope: number;
  last_seen_year: number | null;
  frequency: number;
};

export async function intelligenceSignals(
  supabase: SupabaseClient,
  examId: string | null,
): Promise<{ top: ConceptSignal[]; emerging: ConceptSignal[]; declining: ConceptSignal[]; repeated: ConceptSignal[]; never_asked: number }> {
  let q = supabase.from("pyq_concept_weights")
    .select("concept_id,chapter_id,predicted_importance,weighted_frequency,trend_slope,last_seen_year,frequency")
    .limit(500);
  if (examId) q = q.eq("exam_id", examId);
  const { data } = await q;
  const rows = ((data ?? []) as ConceptSignal[]).map((r) => ({
    ...r,
    predicted_importance: Number(r.predicted_importance ?? 0),
    weighted_frequency: Number(r.weighted_frequency ?? 0),
    trend_slope: Number(r.trend_slope ?? 0),
    frequency: Number(r.frequency ?? 0),
  }));

  const byImportance = [...rows].sort((a, b) => b.predicted_importance - a.predicted_importance);
  const byTrendUp = [...rows].filter((r) => r.trend_slope > 0).sort((a, b) => b.trend_slope - a.trend_slope);
  const byTrendDown = [...rows].filter((r) => r.trend_slope < 0).sort((a, b) => a.trend_slope - b.trend_slope);
  const byFrequency = [...rows].sort((a, b) => b.frequency - a.frequency);

  // Concepts never asked: concepts table minus weighted set.
  const { count: totalConcepts } = await supabase.from("concepts").select("id", { count: "exact", head: true });
  const neverAsked = Math.max(0, (totalConcepts ?? 0) - rows.length);

  return {
    top: byImportance.slice(0, 15),
    emerging: byTrendUp.slice(0, 10),
    declining: byTrendDown.slice(0, 10),
    repeated: byFrequency.slice(0, 10),
    never_asked: neverAsked,
  };
}

// ---------- Cluster Explorer -------------------------------------------

export type ClusterRow = {
  id: string;
  exam_id: string;
  chapter_id: string | null;
  topic_id: string | null;
  concept_id: string | null;
  size: number;
  label: string | null;
  canonical: { id: string; stem: string; year: number | null } | null;
  years: number[];
};

export async function listClusters(
  supabase: SupabaseClient,
  args: { exam_id: string | null; search: string | null; limit: number; offset: number },
): Promise<{ items: ClusterRow[]; total: number }> {
  let q = supabase.from("pyq_clusters")
    .select("id,exam_id,chapter_id,topic_id,concept_id,size,label,canonical_question_id", { count: "exact" })
    .order("size", { ascending: false })
    .range(args.offset, args.offset + args.limit - 1);
  if (args.exam_id) q = q.eq("exam_id", args.exam_id);
  if (args.search) q = q.ilike("label", `%${args.search}%`);
  const { data, count } = await q;
  const clusters = (data ?? []) as Array<{ id: string; exam_id: string; chapter_id: string | null; topic_id: string | null; concept_id: string | null; size: number; label: string | null; canonical_question_id: string | null }>;

  const canonIds = clusters.map((c) => c.canonical_question_id).filter(Boolean) as string[];
  const canonMap = new Map<string, { id: string; stem: string; year: number | null }>();
  if (canonIds.length > 0) {
    const { data: rows } = await supabase.from("pyq_questions").select("id,stem,year").in("id", canonIds);
    for (const r of (rows ?? []) as Array<{ id: string; stem: string; year: number | null }>) canonMap.set(r.id, r);
  }

  const clusterIds = clusters.map((c) => c.id);
  const yearsMap = new Map<string, Set<number>>();
  if (clusterIds.length > 0) {
    const { data: mems } = await supabase.from("pyq_question_clusters")
      .select("cluster_id,question_id").in("cluster_id", clusterIds).limit(1000);
    const qIds = ((mems ?? []) as Array<{ question_id: string }>).map((m) => m.question_id);
    const yearById = new Map<string, number | null>();
    if (qIds.length > 0) {
      const { data: qs } = await supabase.from("pyq_questions").select("id,year").in("id", qIds);
      for (const r of (qs ?? []) as Array<{ id: string; year: number | null }>) yearById.set(r.id, r.year);
    }
    for (const m of (mems ?? []) as Array<{ cluster_id: string; question_id: string }>) {
      const y = yearById.get(m.question_id);
      if (y == null) continue;
      if (!yearsMap.has(m.cluster_id)) yearsMap.set(m.cluster_id, new Set());
      yearsMap.get(m.cluster_id)!.add(y);
    }
  }

  return {
    items: clusters.map((c) => ({
      id: c.id, exam_id: c.exam_id, chapter_id: c.chapter_id, topic_id: c.topic_id,
      concept_id: c.concept_id, size: c.size, label: c.label,
      canonical: c.canonical_question_id ? canonMap.get(c.canonical_question_id) ?? null : null,
      years: Array.from(yearsMap.get(c.id) ?? []).sort((a, b) => b - a),
    })),
    total: count ?? 0,
  };
}

// ---------- Coverage gaps ----------------------------------------------

export type CoverageGaps = {
  missing_embeddings: number;
  unclustered: number;
  missing_explanations: number;
  missing_concept: number;
  missing_metadata: number;
  weak_chapters: Array<{ chapter_id: string; concept_count: number }>;
};

export async function coverageGaps(supabase: SupabaseClient, examId: string | null): Promise<CoverageGaps> {
  const q = <T extends { count: number | null }>(p: PromiseLike<T>) => p.then((r) => r.count ?? 0);
  const scope = <B extends { eq: (col: string, v: string) => B }>(b: B) => (examId ? b.eq("exam_id", examId) : b);

  const [totalQ, embedded, clustered, noExplain, noConcept, noYear] = await Promise.all([
    q(scope(supabase.from("pyq_questions").select("id", { count: "exact", head: true })) as any),
    q(supabase.from("pyq_embeddings").select("question_id", { count: "exact", head: true }) as any),
    q(supabase.from("pyq_question_clusters").select("question_id", { count: "exact", head: true }) as any),
    q(scope(supabase.from("pyq_questions").select("id", { count: "exact", head: true }).is("explanation", null)) as any),
    q(scope(supabase.from("pyq_questions").select("id", { count: "exact", head: true }).is("concept_id", null)) as any),
    q(scope(supabase.from("pyq_questions").select("id", { count: "exact", head: true }).is("year", null)) as any),
  ]);

  // Weak chapters: chapters in pyq_concept_weights with <3 concepts.
  const weight = supabase.from("pyq_concept_weights").select("chapter_id,concept_id").limit(2000);
  const { data: w } = await (examId ? weight.eq("exam_id", examId) : weight);
  const chapMap = new Map<string, number>();
  for (const r of (w ?? []) as Array<{ chapter_id: string | null }>) {
    if (!r.chapter_id) continue;
    chapMap.set(r.chapter_id, (chapMap.get(r.chapter_id) ?? 0) + 1);
  }
  const weak = Array.from(chapMap.entries()).filter(([, n]) => n < 3).map(([chapter_id, concept_count]) => ({ chapter_id, concept_count }));

  return {
    missing_embeddings: Math.max(0, totalQ - embedded),
    unclustered: Math.max(0, totalQ - clustered),
    missing_explanations: noExplain,
    missing_concept: noConcept,
    missing_metadata: noYear,
    weak_chapters: weak.slice(0, 20),
  };
}

// ---------- Worker health ----------------------------------------------

export type WorkerHealth = {
  queued: number;
  leased: number;
  failed: number;
  completed_24h: number;
  avg_latency_ms: number | null;
  processing_rate_per_min: number | null;
  last_completed_at: string | null;
  last_reindex_at: string | null;
  total_retries: number;
};

export async function workerHealth(supabase: SupabaseClient): Promise<WorkerHealth> {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const q = <T extends { count: number | null }>(p: PromiseLike<T>) => p.then((r) => r.count ?? 0);

  const [queued, leased, failed, completed24] = await Promise.all([
    q(supabase.from("content_ingestion_jobs").select("id", { count: "exact", head: true }).eq("status", "queued") as any),
    q(supabase.from("content_ingestion_jobs").select("id", { count: "exact", head: true }).eq("status", "leased") as any),
    q(supabase.from("content_ingestion_jobs").select("id", { count: "exact", head: true }).eq("status", "failed") as any),
    q(supabase.from("content_ingestion_jobs").select("id", { count: "exact", head: true }).eq("status", "completed").gte("completed_at", since) as any),
  ]);

  // Latency + last completion.
  const { data: latRows } = await supabase.from("content_ingestion_jobs")
    .select("started_at,completed_at,attempts")
    .eq("status", "completed").gte("completed_at", since).limit(200);
  const latencies = ((latRows ?? []) as Array<{ started_at: string | null; completed_at: string | null; attempts: number }>)
    .map((r) => (r.started_at && r.completed_at ? new Date(r.completed_at).getTime() - new Date(r.started_at).getTime() : null))
    .filter((n): n is number => n !== null && n > 0);
  const avg = latencies.length ? Math.round(latencies.reduce((s, n) => s + n, 0) / latencies.length) : null;
  const retries = ((latRows ?? []) as Array<{ attempts: number }>).reduce((s, r) => s + Math.max(0, r.attempts - 1), 0);
  const rate = completed24 > 0 ? Number((completed24 / (24 * 60)).toFixed(3)) : null;

  const { data: lastDone } = await supabase.from("content_ingestion_jobs")
    .select("completed_at").eq("status", "completed").order("completed_at", { ascending: false }).limit(1).maybeSingle();

  const { data: lastReindex } = await supabase.from("learning_events")
    .select("occurred_at").eq("event_type", "pyq_reindex").order("occurred_at", { ascending: false }).limit(1).maybeSingle();

  return {
    queued, leased, failed, completed_24h: completed24,
    avg_latency_ms: avg, processing_rate_per_min: rate,
    last_completed_at: lastDone?.completed_at ?? null,
    last_reindex_at: (lastReindex as { occurred_at: string } | null)?.occurred_at ?? null,
    total_retries: retries,
  };
}

// ---------- Analytics --------------------------------------------------

export type AnalyticsSummary = {
  daily_ingestion: number;
  daily_promotions: number;
  embedding_growth_7d: number;
  cluster_growth_7d: number;
  raman_pyq_uses_7d: number;
  mock_generations_7d: number;
  quiz_generations_7d: number;
  revision_generations_7d: number;
  planner_generations_7d: number;
  retrieval_hits_7d: number;
};

export async function analyticsSummary(supabase: SupabaseClient): Promise<AnalyticsSummary> {
  const day = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const week = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const q = <T extends { count: number | null }>(p: PromiseLike<T>) => p.then((r) => r.count ?? 0);
  const evt = (type: string, since: string) => q(supabase.from("learning_events").select("id", { count: "exact", head: true }).eq("event_type", type).gte("occurred_at", since) as any);

  const [ingest, promo, emb, clus, raman, mock, quiz, rev, planner, retrieval] = await Promise.all([
    q(supabase.from("content_extracted_items").select("id", { count: "exact", head: true }).gte("created_at", day) as any),
    q(supabase.from("content_extracted_items").select("id", { count: "exact", head: true }).eq("promotion_status", "promoted").gte("approved_at", day) as any),
    q(supabase.from("pyq_embeddings").select("question_id", { count: "exact", head: true }) as any).then((n) => n, () => 0),
    q(supabase.from("pyq_clusters").select("id", { count: "exact", head: true }).gte("created_at", week) as any),
    evt("pyq_raman_used", week),
    evt("pyq_mock_generated", week),
    evt("pyq_quiz_generated", week),
    evt("pyq_revision_pack", week),
    evt("pyq_study_plan_generated", week),
    evt("pyq_retrieval_hit", week),
  ]);

  return {
    daily_ingestion: ingest,
    daily_promotions: promo,
    embedding_growth_7d: emb,
    cluster_growth_7d: clus,
    raman_pyq_uses_7d: raman,
    mock_generations_7d: mock,
    quiz_generations_7d: quiz,
    revision_generations_7d: rev,
    planner_generations_7d: planner,
    retrieval_hits_7d: retrieval,
  };
}

// ---------- Global search ----------------------------------------------

export type SearchHit = { kind: "exam" | "subject" | "chapter" | "topic" | "concept" | "question" | "cluster"; id: string; label: string; hint: string | null };

export async function globalSearch(supabase: SupabaseClient, query: string, limit: number): Promise<SearchHit[]> {
  const term = `%${query}%`;
  const results: SearchHit[] = [];
  const [exams, subjects, chapters, topics, concepts, questions, clusters] = await Promise.all([
    supabase.from("exams").select("id,name").ilike("name", term).limit(limit),
    supabase.from("exam_subjects").select("id,name").ilike("name", term).limit(limit),
    supabase.from("exam_chapters").select("id,name").ilike("name", term).limit(limit),
    supabase.from("exam_topics").select("id,name").ilike("name", term).limit(limit),
    supabase.from("concepts").select("id,title,subject").ilike("title", term).limit(limit),
    supabase.from("pyq_questions").select("id,stem,year").ilike("stem", term).limit(limit),
    supabase.from("pyq_clusters").select("id,label,size").ilike("label", term).limit(limit),
  ]);
  for (const r of (exams.data ?? []) as any[]) results.push({ kind: "exam", id: r.id, label: r.name, hint: null });
  for (const r of (subjects.data ?? []) as any[]) results.push({ kind: "subject", id: r.id, label: r.name, hint: null });
  for (const r of (chapters.data ?? []) as any[]) results.push({ kind: "chapter", id: r.id, label: r.name, hint: null });
  for (const r of (topics.data ?? []) as any[]) results.push({ kind: "topic", id: r.id, label: r.name, hint: null });
  for (const r of (concepts.data ?? []) as any[]) results.push({ kind: "concept", id: r.id, label: r.title, hint: r.subject });
  for (const r of (questions.data ?? []) as any[]) results.push({ kind: "question", id: r.id, label: String(r.stem ?? "").slice(0, 100), hint: r.year ? `Year ${r.year}` : null });
  for (const r of (clusters.data ?? []) as any[]) results.push({ kind: "cluster", id: r.id, label: r.label ?? "(cluster)", hint: `size ${r.size}` });
  return results;
}

// ---------- Audit log --------------------------------------------------

export type AuditEntry = {
  id: string;
  at: string;
  kind: string;
  actor: string | null;
  detail: string;
};

export async function auditLog(supabase: SupabaseClient, limit: number): Promise<AuditEntry[]> {
  const [reviews, events] = await Promise.all([
    supabase.from("content_review_events").select("id,action,created_at,actor_id,payload").order("created_at", { ascending: false }).limit(limit),
    supabase.from("learning_events").select("id,event_type,occurred_at,payload,user_id")
      .in("event_type", ["pyq_reindex", "pyq_manual_promotion", "pyq_maintenance"])
      .order("occurred_at", { ascending: false }).limit(limit),
  ]);
  const out: AuditEntry[] = [];
  for (const r of ((reviews.data ?? []) as Array<{ id: string; action: string; created_at: string; actor_id: string | null; payload: Record<string, unknown> | null }>)) {
    out.push({ id: r.id, at: r.created_at, kind: `review:${r.action}`, actor: r.actor_id, detail: shortJson(r.payload) });
  }
  for (const e of ((events.data ?? []) as Array<{ id: string; event_type: string; occurred_at: string; payload: Record<string, unknown> | null; user_id: string | null }>)) {
    out.push({ id: e.id, at: e.occurred_at, kind: e.event_type, actor: e.user_id, detail: shortJson(e.payload) });
  }
  return out.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, limit);
}

// ---------- Maintenance actions ----------------------------------------

export async function retryFailedJobs(supabase: SupabaseClient): Promise<{ retried: number }> {
  const { data, error } = await supabase.from("content_ingestion_jobs")
    .update({ status: "queued", leased_at: null, lease_token: null, last_error: null, scheduled_at: new Date().toISOString() })
    .eq("status", "failed").select("id");
  if (error) throw new Error(error.message);
  return { retried: (data ?? []).length };
}

export async function refreshConceptWeightsAction(_supabase: SupabaseClient, examId: string | null): Promise<{ rows: number }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("refresh_pyq_concept_weights", examId ? { _exam_id: examId } : {});
  if (error) throw new Error(error.message);
  return { rows: Number(data ?? 0) };
}

export async function logMaintenance(supabase: SupabaseClient, userId: string, action: string, detail: Record<string, unknown>): Promise<void> {
  await supabase.from("learning_events").insert({
    user_id: userId,
    event_type: "pyq_maintenance",
    payload: { action, ...detail } as unknown as Record<string, unknown>,
  } as never);
}

function shortJson(v: unknown): string {
  if (v == null) return "";
  try { return JSON.stringify(v).slice(0, 200); } catch { return ""; }
}
