/**
 * Flashcards V5 — memory heatmap.
 *
 * Replace generic analytics with three meaningful buckets: Strong,
 * Fading, Weak. Each bucket exposes the card ids inside it so tapping
 * the bucket immediately launches a targeted review — no dashboards,
 * no charts, no percentages the student has to interpret.
 *
 * Pure — takes an array of cards + scheduler state and returns the
 * bucketed shape.
 */

import type { Flashcard } from "@/lib/flashcards";

export type HeatBucket = "strong" | "fading" | "weak";

export interface HeatSlice {
  bucket: HeatBucket;
  label: string;
  helper: string;
  cardIds: string[];
}

export interface HeatSchedulerRow {
  cardId: string;
  /** SM-2 ease factor — 2.5 default; lower = harder. */
  ease?: number;
  /** Days since last review; higher = more decayed. */
  daysSinceReview?: number;
  /** Number of consecutive successful reviews. */
  streak?: number;
  /** True if the last confidence was "again". */
  lastFailed?: boolean;
}

export interface MemoryHeatmap {
  strong: HeatSlice;
  fading: HeatSlice;
  weak: HeatSlice;
  /** Total cards represented; excludes brand-new (never reviewed) cards. */
  total: number;
}

/**
 * Bucket a card by its scheduler state.
 *
 * Weak   — last rating was "again", OR streak <= 1 with ease < 2.0
 * Fading — decayed but not failed: daysSinceReview / (streak+1) >= 3
 * Strong — everything else that has been reviewed successfully
 */
function classify(row: HeatSchedulerRow): HeatBucket {
  if (row.lastFailed) return "weak";
  const ease = row.ease ?? 2.5;
  const streak = row.streak ?? 0;
  if (streak <= 1 && ease < 2.0) return "weak";
  const decay = (row.daysSinceReview ?? 0) / Math.max(1, streak + 1);
  if (decay >= 3) return "fading";
  return "strong";
}

export function buildHeatmap(
  cards: Flashcard[],
  schedulerRows: HeatSchedulerRow[],
): MemoryHeatmap {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const strong: string[] = [];
  const fading: string[] = [];
  const weak: string[] = [];
  for (const row of schedulerRows) {
    if (!byId.has(row.cardId)) continue;
    const b = classify(row);
    (b === "strong" ? strong : b === "fading" ? fading : weak).push(row.cardId);
  }
  return {
    strong: {
      bucket: "strong",
      label: "Strong",
      helper: "Comfortably remembered",
      cardIds: strong,
    },
    fading: {
      bucket: "fading",
      label: "Fading",
      helper: "Due for a gentle refresh",
      cardIds: fading,
    },
    weak: {
      bucket: "weak",
      label: "Weak",
      helper: "Needs focused work",
      cardIds: weak,
    },
    total: strong.length + fading.length + weak.length,
  };
}
