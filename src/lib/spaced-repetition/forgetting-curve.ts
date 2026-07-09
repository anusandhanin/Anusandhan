/**
 * Spaced Repetition — forgetting curve.
 *
 * Utilities that project retention forward in time, so the coach and
 * calendar view can render curves + expected next-review dates. All
 * derived from `MemoryState`; no storage.
 */

import { retrievability, type MemoryState } from "./memory-model";

export type ForgettingSample = { t_days: number; retention: number };

export function projectRetention(state: MemoryState, days: number, samples = 24): ForgettingSample[] {
  const out: ForgettingSample[] = [];
  if (!state.last_reviewed_at || state.stability <= 0) return out;
  const last = Date.parse(state.last_reviewed_at);
  for (let i = 0; i <= samples; i++) {
    const t = (i / samples) * days;
    const when = new Date(last + t * 86_400_000);
    out.push({ t_days: t, retention: retrievability(state, when) });
  }
  return out;
}

export function daysUntilRetention(state: MemoryState, target: number): number {
  const t = Math.max(0.01, Math.min(0.99, target));
  if (state.stability <= 0) return 0;
  return Math.max(0, -state.stability * Math.log(t));
}

export type RecoveryDifficulty = "trivial" | "moderate" | "hard" | "critical";

export function recoveryDifficulty(state: MemoryState, now = new Date()): RecoveryDifficulty {
  const r = retrievability(state, now);
  if (r >= 0.8) return "trivial";
  if (r >= 0.5) return "moderate";
  if (r >= 0.2) return "hard";
  return "critical";
}
