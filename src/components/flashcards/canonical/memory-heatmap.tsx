/**
 * Flashcards V5 — Memory Heatmap card.
 *
 * A calm, textless-chart visual of Strong / Fading / Weak. Clicking any
 * slice launches a targeted review in that bucket via `onReview`. No
 * numbers unless the student hovers/focuses — the goal is a felt sense
 * of where their memory stands, not a dashboard.
 *
 * Accessible: each slice is a real <button>, has an aria-label with the
 * bucket + count, and animates softly under `prefers-reduced-motion`.
 */

import { motion, useReducedMotion } from "framer-motion";
import type { HeatBucket, MemoryHeatmap } from "@/lib/flashcards/v5";
import { DURATION, EASE } from "@/lib/flashcards/v5";

const TONE: Record<HeatBucket, { dot: string; ring: string; ink: string }> = {
  strong: { dot: "bg-emerald-500", ring: "ring-emerald-200/60", ink: "text-emerald-900" },
  fading: { dot: "bg-amber-500",   ring: "ring-amber-200/60",   ink: "text-amber-900" },
  weak:   { dot: "bg-rose-500",    ring: "ring-rose-200/60",    ink: "text-rose-900" },
};

export function MemoryHeatmapCard(props: {
  heatmap: MemoryHeatmap;
  onReview: (bucket: HeatBucket) => void;
}) {
  const { heatmap, onReview } = props;
  const reduced = useReducedMotion();
  if (heatmap.total === 0) return null;

  const slices = [heatmap.weak, heatmap.fading, heatmap.strong];

  return (
    <motion.section
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : DURATION.base, ease: EASE.out }}
      className="rounded-3xl bg-canvas-bg-alt/50 p-5 sm:p-6"
      aria-label="Memory map"
    >
      <div className="flex items-baseline justify-between mb-4">
        <h3 className="font-heading text-base font-semibold tracking-tight">Memory map</h3>
        <span className="text-xs text-canvas-ink/50 tabular-nums">
          {heatmap.total} card{heatmap.total === 1 ? "" : "s"}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {slices.map((slice) => {
          const t = TONE[slice.bucket];
          const disabled = slice.cardIds.length === 0;
          return (
            <motion.button
              key={slice.bucket}
              type="button"
              disabled={disabled}
              onClick={() => onReview(slice.bucket)}
              whileHover={reduced || disabled ? undefined : { y: -2 }}
              whileTap={reduced || disabled ? undefined : { scale: 0.98 }}
              transition={{ duration: DURATION.short, ease: EASE.out }}
              aria-label={`${slice.label}: ${slice.cardIds.length} card${slice.cardIds.length === 1 ? "" : "s"}. ${slice.helper}`}
              className={`group text-left rounded-2xl bg-white/70 p-4 ring-1 ${t.ring} disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink/25 transition`}
            >
              <span className={`inline-flex items-center gap-2 ${t.ink}`}>
                <span className={`size-2 rounded-full ${t.dot}`} aria-hidden />
                <span className="text-sm font-semibold">{slice.label}</span>
              </span>
              <div className="mt-1 text-2xl font-heading font-semibold tabular-nums">
                {slice.cardIds.length}
              </div>
              <div className="mt-0.5 text-[11px] text-canvas-ink/55">{slice.helper}</div>
            </motion.button>
          );
        })}
      </div>
    </motion.section>
  );
}
