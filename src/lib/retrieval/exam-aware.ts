// Slice 4 — Exam-Aware Hybrid Retrieval facade.
//
// Every AI feature (Raman, Classroom, Exam Hub, Mock Builder, Notes, …)
// should call `retrieveWithExamContext(...)` instead of touching the
// RetrievalEngine directly. The facade is the ONLY place that couples the
// retrieval pipeline to the learner's exam — it never reads exam tables
// itself; it consumes the canonical context produced by ExamContextProvider
// (client) or `loadExamContext()` (server).
//
// What it adds on top of `RetrievalEngine.retrieveContext`:
//   1. Query expansion — silently rewrites the user's query with the
//      primary exam name, category, and pedagogical hints (PYQ patterns,
//      difficulty, common mistakes) so the vector/keyword retrievers get
//      exam-grounded text.
//   2. Priority order — runs the retrieval in tiers (primary → secondary →
//      same-category → related → general) and concatenates results so the
//      primary exam always dominates the ranked head.
//   3. Telemetry — records per-tier latency and an `examMatchScore` for
//      later optimization.
//
// The user never sees the expanded query.

import type { RetrievalEngine } from "./engine";
import type { RetrievalContext, RetrievalQuery, RetrievalResult } from "./types";

/**
 * Minimal exam-context surface consumed by the facade. This intentionally
 * mirrors ExamContextValue / NormalizedExamContext fields — callers pass
 * whichever shape they already have; nothing else in the pipeline reads
 * exam tables directly.
 */
export interface ExamRetrievalContext {
  primary: { id: string; name: string; shortName?: string | null; slug?: string | null } | null;
  secondary?: { id: string; name: string; shortName?: string | null }[];
  category?: { id: string; name: string } | null;
  relatedExamIds?: string[];
  preferredLanguage?: string | null;
}

export interface ExamAwareRetrievalOptions {
  /** Base query — the raw user text plus any explicit filters the caller wants. */
  query: Omit<RetrievalQuery, "exam"> & { exam?: string };
  exam: ExamRetrievalContext;
  /** Disable silent query expansion (default: enabled). */
  skipExpansion?: boolean;
  /** Limit per tier. Defaults roughly proportional to priority. */
  tierLimits?: Partial<Record<ExamTier, number>>;
}

export type ExamTier = "primary" | "secondary" | "category" | "related" | "general";

export interface ExamAwareRetrievalResult extends RetrievalContext {
  examTelemetry: {
    tierMs: Record<ExamTier, number>;
    tierCounts: Record<ExamTier, number>;
    examMatchScore: number;
    expandedQuery: string;
  };
}

const DEFAULT_TIER_LIMITS: Record<ExamTier, number> = {
  primary: 12,
  secondary: 6,
  category: 4,
  related: 3,
  general: 3,
};

/**
 * Expand the user's raw query with exam-specific priming so downstream
 * retrievers (vector, keyword, PYQ) find aligned content. The expansion
 * is opinionated but deterministic — same input → same output — so the
 * retrieval cache stays effective.
 */
export function expandQueryForExam(rawText: string, exam: ExamRetrievalContext): string {
  const primary = exam.primary?.shortName || exam.primary?.name;
  if (!primary) return rawText;

  const bits: string[] = [rawText.trim()];
  bits.push(`for ${primary}`);
  if (exam.category?.name) bits.push(`(${exam.category.name})`);
  bits.push("with PYQ-oriented approach, expected difficulty, common mistakes, and previous-year trends");
  return bits.join(" ");
}

/**
 * Run the retrieval engine as tiered passes and merge, so the primary
 * exam dominates the ranked head and general content acts only as a
 * fallback. Each tier is an ordinary `retrieveContext` call — the engine's
 * cache, reranker, and telemetry keep working unchanged.
 */
export async function retrieveWithExamContext(
  engine: RetrievalEngine,
  opts: ExamAwareRetrievalOptions,
): Promise<ExamAwareRetrievalResult> {
  const { exam, query } = opts;
  const limits = { ...DEFAULT_TIER_LIMITS, ...(opts.tierLimits ?? {}) };
  const expandedText = opts.skipExpansion ? query.text : expandQueryForExam(query.text, exam);

  const tiers: { tier: ExamTier; examId?: string }[] = [];
  if (exam.primary?.id) tiers.push({ tier: "primary", examId: exam.primary.id });
  for (const s of exam.secondary ?? []) tiers.push({ tier: "secondary", examId: s.id });
  if (exam.category?.id) tiers.push({ tier: "category", examId: exam.category.id });
  for (const id of exam.relatedExamIds ?? []) tiers.push({ tier: "related", examId: id });
  tiers.push({ tier: "general" }); // no exam filter — general educational content

  const tierMs: Record<ExamTier, number> = { primary: 0, secondary: 0, category: 0, related: 0, general: 0 };
  const tierCounts: Record<ExamTier, number> = { primary: 0, secondary: 0, category: 0, related: 0, general: 0 };
  const seen = new Set<string>();
  const merged: RetrievalResult[] = [];
  let lastCtx: RetrievalContext | null = null;

  for (const { tier, examId } of tiers) {
    const t0 = Date.now();
    const ctx = await engine.retrieveContext({
      ...query,
      text: expandedText,
      exam: examId,
      language: query.language ?? exam.preferredLanguage ?? undefined,
      limit: limits[tier],
    } satisfies RetrievalQuery);
    tierMs[tier] += Date.now() - t0;
    lastCtx = ctx;

    for (const r of ctx.results) {
      if (seen.has(r.entity.id)) continue;
      seen.add(r.entity.id);
      // Tier-priority boost so primary always outranks fallback content
      // even when raw similarity is lower.
      const boost = tierBoost(tier);
      merged.push({ ...r, score: r.score * boost, reasons: [...r.reasons, `tier:${tier}`] });
      tierCounts[tier] += 1;
    }
    if (merged.length >= (query.limit ?? 20)) break;
  }

  merged.sort((a, b) => b.score - a.score);
  const capped = merged.slice(0, query.limit ?? 20);

  const primaryHits = tierCounts.primary;
  const total = capped.length || 1;
  const examMatchScore = primaryHits / total;

  // Reuse the last tier's assembled context text/citations shape but swap in
  // the merged results so downstream consumers see the ranked-head view.
  const base = lastCtx!;
  return {
    ...base,
    results: capped,
    examTelemetry: { tierMs, tierCounts, examMatchScore, expandedQuery: expandedText },
  };
}

function tierBoost(tier: ExamTier): number {
  switch (tier) {
    case "primary": return 1.5;
    case "secondary": return 1.2;
    case "category": return 1.05;
    case "related": return 0.95;
    case "general": return 0.8;
  }
}
