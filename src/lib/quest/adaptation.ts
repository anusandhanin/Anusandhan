/**
 * Raman Quest — dynamic difficulty (client-side, invisible).
 *
 * Given the running roll-up of RoomResults, produce a soft "tempo" the
 * player uses to nudge time budgets and hint availability. Never rewrites
 * AI content — just tunes presentation.
 */
import type { RoomResult } from "./types";

export type QuestTempo = {
  /** -1 = ease off · 0 = steady · +1 = raise difficulty */
  direction: -1 | 0 | 1;
  /** Suggested per-item time budget in seconds. */
  timeBudgetSec: number;
  /** Whether the next room should surface an extra hint slot. */
  offerExtraHint: boolean;
  /** Human-readable one-liner for Raman. */
  note: string;
};

export function computeTempo(results: RoomResult[]): QuestTempo {
  if (!results.length) {
    return { direction: 0, timeBudgetSec: 45, offerExtraHint: false, note: "Warming up." };
  }
  const last = results[results.length - 1];
  const rollingAcc = avg(results.slice(-3).map((r) => r.accuracyPct));
  const hintPressure = results.slice(-3).reduce((s, r) => s + r.hintsUsed, 0) / Math.max(1, Math.min(3, results.length));

  if (rollingAcc >= 88 && hintPressure < 0.7) {
    return { direction: 1, timeBudgetSec: 30, offerExtraHint: false, note: "You're on fire — raising the bar." };
  }
  if (rollingAcc < 55 || hintPressure >= 2) {
    return { direction: -1, timeBudgetSec: 70, offerExtraHint: true, note: "Let's take a beat and steady the base." };
  }
  return { direction: 0, timeBudgetSec: 45 + (last.hintsUsed > 1 ? 10 : 0), offerExtraHint: last.hintsUsed > 1, note: "Nice tempo. Keep it going." };
}

function avg(xs: number[]): number {
  return xs.length ? xs.reduce((s, n) => s + n, 0) / xs.length : 0;
}
