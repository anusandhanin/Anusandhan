/**
 * Raman Quest — scoring & medal calculation.
 *
 * Pure functions: given per-room results, compute the final accuracy,
 * average time, XP, and medal tier. Medals never regress below Bronze —
 * every completed adventure earns something.
 */
import type { QuestMedal, RoomResult } from "./types";

export type QuestSummary = {
  accuracyPct: number;
  avgTimeMs: number;
  hintsUsed: number;
  medal: QuestMedal;
  xpEarned: number;
  strengths: string[];
  weaknesses: string[];
};

const MEDAL_ORDER: QuestMedal[] = ["bronze","silver","gold","diamond","master","legend"];

export function computeQuestSummary(results: RoomResult[]): QuestSummary {
  if (!results.length) {
    return {
      accuracyPct: 0, avgTimeMs: 0, hintsUsed: 0,
      medal: "bronze", xpEarned: 0, strengths: [], weaknesses: [],
    };
  }
  const accuracyPct = results.reduce((s, r) => s + r.accuracyPct, 0) / results.length;
  const avgTimeMs = Math.round(results.reduce((s, r) => s + r.timeMs, 0) / results.length);
  const hintsUsed = results.reduce((s, r) => s + r.hintsUsed, 0);

  // Concept-level rollup (best-effort — some challenges may omit keys).
  const perConcept = new Map<string, { correct: number; total: number }>();
  for (const r of results) {
    for (const k of r.conceptKeys) {
      const acc = perConcept.get(k) ?? { correct: 0, total: 0 };
      acc.total += 1;
      if (r.accuracyPct >= 70) acc.correct += 1;
      perConcept.set(k, acc);
    }
  }
  const scored = Array.from(perConcept.entries())
    .map(([key, v]) => ({ key, pct: v.total ? (v.correct / v.total) * 100 : 0 }))
    .sort((a, b) => b.pct - a.pct);
  const strengths = scored.filter((c) => c.pct >= 75).slice(0, 3).map((c) => c.key);
  const weaknesses = scored.filter((c) => c.pct < 50).slice(0, 3).map((c) => c.key);

  const medal = pickMedal({ accuracyPct, hintsUsed, roomCount: results.length });
  const xpEarned = pickXp({ accuracyPct, hintsUsed, roomCount: results.length, medal });

  return { accuracyPct: round(accuracyPct), avgTimeMs, hintsUsed, medal, xpEarned, strengths, weaknesses };
}

function pickMedal(input: { accuracyPct: number; hintsUsed: number; roomCount: number }): QuestMedal {
  const { accuracyPct, hintsUsed, roomCount } = input;
  const hintPressure = hintsUsed / Math.max(1, roomCount);
  if (accuracyPct >= 97 && hintPressure < 0.3) return "legend";
  if (accuracyPct >= 92 && hintPressure < 0.5) return "master";
  if (accuracyPct >= 85) return "diamond";
  if (accuracyPct >= 75) return "gold";
  if (accuracyPct >= 60) return "silver";
  return "bronze";
}

function pickXp(input: { accuracyPct: number; hintsUsed: number; roomCount: number; medal: QuestMedal }): number {
  const base = input.roomCount * 25;
  const bonus = Math.round(input.accuracyPct * 0.8);
  const hintPenalty = input.hintsUsed * 3;
  const medalMultiplier = 1 + MEDAL_ORDER.indexOf(input.medal) * 0.1;
  return Math.max(10, Math.round((base + bonus - hintPenalty) * medalMultiplier));
}

function round(n: number): number { return Math.round(n * 10) / 10; }

/** Convert a raw challenge grade (correct / total) into a RoomResult. */
export function toRoomResult(input: {
  startedAt: number;
  correctItemCount: number;
  totalItemCount: number;
  hintsUsed: number;
  conceptKeys: string[];
}): RoomResult {
  const { startedAt, correctItemCount, totalItemCount, hintsUsed, conceptKeys } = input;
  const timeMs = Math.max(0, Date.now() - startedAt);
  const accuracyPct = totalItemCount > 0 ? (correctItemCount / totalItemCount) * 100 : 0;
  return {
    accuracyPct: round(accuracyPct),
    timeMs,
    hintsUsed,
    correctItemCount,
    totalItemCount,
    conceptKeys,
  };
}

/** Combo counter — correct rooms lift, misses reset. Missing never punishes. */
export function nextCombo(prev: number, result: RoomResult): number {
  return result.accuracyPct >= 80 ? prev + 1 : 0;
}

/** True when the whole quest was cleared without hints at ≥99% first pass. */
export function isPerfectRun(results: RoomResult[]): boolean {
  if (!results.length) return false;
  return results.every((r) => r.accuracyPct >= 99 && r.hintsUsed === 0);
}
