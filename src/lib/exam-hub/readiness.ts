// Exam readiness projections — pure functions turning a student's readiness
// (0..100) into expected raw score, percentile, and cutoff-clearance
// probability given historical cutoff rows.

export type CutoffRow = {
  year: number;
  category: string;
  cutoff_marks: number | null;
  cutoff_percentile: number | null;
};

export type ReadinessProjection = {
  expectedScore: number;      // percentage 0..100 of exam max
  expectedPercentile: number; // 0..100
  cutoffClearanceProb: number; // 0..1
  usedCutoff: number | null;
  narrative: string;
};

/**
 * Convert 0..100 readiness into an expected raw-score percentage.
 * Curve: below 20 → near-zero; 20..80 → linear-ish; 80..100 → asymptotic.
 * Adds a small noise band tied to inputs so identical readiness is stable.
 */
export function expectedScorePct(readiness: number, retentionScore = 0.7): number {
  const r = Math.max(0, Math.min(100, readiness)) / 100;
  const base = 100 * (1 - Math.exp(-2.2 * r));   // asymptotic ceiling
  const retentionAdj = 0.85 + 0.15 * Math.max(0, Math.min(1, retentionScore));
  return Math.round(base * retentionAdj);
}

/** Map expected score % to a percentile using a sigmoid centred on 50%. */
export function expectedPercentile(scorePct: number): number {
  const x = (scorePct - 50) / 12;
  const p = 100 / (1 + Math.exp(-x));
  return Math.round(Math.max(1, Math.min(99, p)));
}

/**
 * Probability the student clears the given cutoff.
 * Uses a logistic on the margin (expectedScorePct − cutoffPct), scaled by
 * a confidence width. Bounded 0.02..0.98.
 */
export function cutoffClearanceProb(scorePct: number, cutoffPct: number | null): number {
  if (cutoffPct == null) return 0.5;
  const margin = scorePct - cutoffPct;
  const p = 1 / (1 + Math.exp(-margin / 6));
  return Math.max(0.02, Math.min(0.98, p));
}

/** Prefer the latest year for the student's category (fallback: general/any). */
export function pickRelevantCutoff(
  cutoffs: CutoffRow[],
  category = "general",
): number | null {
  if (!cutoffs.length) return null;
  const cat = category.toLowerCase();
  const sorted = [...cutoffs].sort((a, b) => b.year - a.year);
  const forCat = sorted.find((c) => c.category.toLowerCase() === cat);
  const pick = forCat ?? sorted[0];
  return pick.cutoff_marks ?? pick.cutoff_percentile ?? null;
}

export function projectReadiness(
  readiness: number,
  cutoffs: CutoffRow[],
  opts: { retentionScore?: number; category?: string } = {},
): ReadinessProjection {
  const score = expectedScorePct(readiness, opts.retentionScore ?? 0.7);
  const percentile = expectedPercentile(score);
  const cutoff = pickRelevantCutoff(cutoffs, opts.category);
  const prob = cutoffClearanceProb(score, cutoff);
  const narrative =
    prob >= 0.75 ? "On track to comfortably clear the latest cutoff."
    : prob >= 0.5 ? "Borderline — one focused push in weak areas tips this positive."
    : prob >= 0.25 ? "Below cutoff pace — tighten fundamentals and PYQ practice."
    : "Foundation stage — steady daily practice will move this quickly.";
  return { expectedScore: score, expectedPercentile: percentile, cutoffClearanceProb: prob, usedCutoff: cutoff, narrative };
}
