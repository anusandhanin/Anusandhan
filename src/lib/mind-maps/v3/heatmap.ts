/**
 * Mind Maps V3 — learning heatmap.
 *
 * Maps a per-node mastery tier to a warm-white-friendly colour token used
 * by the canvas overlay. Colours are additive (they modulate a stroke or
 * a soft halo) — never replace the semantic node styling.
 */
import type { MasteryTier, NodeMemory } from "./types";

/**
 * Palette chosen to match the rest of Anusandhan: emerald for mastered,
 * amber for review, orange for weak, rose for forgotten, slate for unseen.
 * No purple. All values are safe on the warm-white (#faf7f1) surface and
 * on dark slate-950.
 */
export const HEATMAP: Record<MasteryTier, {
  label: string;
  halo: string;          // outer glow / ring
  stroke: string;        // border colour
  dot: string;           // legend swatch
  chipBg: string;        // subtle chip background
  chipText: string;      // chip text
}> = {
  mastered:  { label: "Mastered",         halo: "shadow-[0_0_0_3px_rgba(16,185,129,.18)]", stroke: "border-emerald-400/60", dot: "bg-emerald-500", chipBg: "bg-emerald-50 dark:bg-emerald-500/10", chipText: "text-emerald-700 dark:text-emerald-300" },
  review:    { label: "Needs review",     halo: "shadow-[0_0_0_3px_rgba(245,158,11,.18)]", stroke: "border-amber-400/60",   dot: "bg-amber-500",   chipBg: "bg-amber-50 dark:bg-amber-500/10",     chipText: "text-amber-700 dark:text-amber-300" },
  weak:      { label: "Weak",             halo: "shadow-[0_0_0_3px_rgba(249,115,22,.20)]", stroke: "border-orange-400/70",  dot: "bg-orange-500",  chipBg: "bg-orange-50 dark:bg-orange-500/10",   chipText: "text-orange-700 dark:text-orange-300" },
  forgotten: { label: "Forgotten",        halo: "shadow-[0_0_0_3px_rgba(244,63,94,.22)]",  stroke: "border-rose-400/70",    dot: "bg-rose-500",    chipBg: "bg-rose-50 dark:bg-rose-500/10",       chipText: "text-rose-700 dark:text-rose-300" },
  unseen:    { label: "Not started",      halo: "",                                        stroke: "border-slate-200",       dot: "bg-slate-300",  chipBg: "bg-slate-50 dark:bg-slate-800/60",     chipText: "text-slate-600 dark:text-slate-400" },
};

/** Derive a mastery tier from a NodeMemory record. Pure helper — no I/O. */
export function tierFromMemory(m?: NodeMemory | null, now = Date.now()): MasteryTier {
  if (!m) return "unseen";
  if (m.masteryTier) return m.masteryTier;

  const DAY = 86_400_000;
  const last = m.lastRevisedAt ?? m.lastOpenedAt ?? m.createdAt;
  const daysSince = (now - last) / DAY;
  const trend = m.masteryTrend ?? 0;

  if (trend >= 0.6 && daysSince < 30) return "mastered";
  if (daysSince > 60 && trend < 0)    return "forgotten";
  if (trend < -0.2)                    return "weak";
  if (m.reviewDueAt && m.reviewDueAt <= now) return "review";
  if (trend >= 0.2)                    return "mastered";
  return m.lastOpenedAt ? "review" : "unseen";
}

/** Legend rows for the canvas overlay toggle. */
export function heatmapLegend() {
  return (Object.keys(HEATMAP) as MasteryTier[]).map((k) => ({
    tier: k,
    ...HEATMAP[k],
  }));
}
