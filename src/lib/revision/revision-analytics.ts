/**
 * Revision Analytics — read-only derivations over history entries.
 * Consumers surface consistency, retention, recovery, and streak metrics.
 */

import type { RevisionHistoryEntry } from "./revision-history";

export type RevisionAnalytics = {
  sessions: number;
  total_ms: number;
  avg_confidence: number;
  reviewed_items: number;
  distinct_concepts: number;
  active_days: number;
  current_streak_days: number;
  longest_streak_days: number;
  retention_index: number;      // 0..1 rolling avg confidence
  recovery_rate: number;        // improvement in confidence over time
};

function dayKey(iso?: string): string | null {
  if (!iso) return null;
  return iso.slice(0, 10);
}

function streaks(days: string[]): { current: number; longest: number } {
  if (!days.length) return { current: 0, longest: 0 };
  const sorted = Array.from(new Set(days)).sort();
  let longest = 1, cur = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i - 1] + "T00:00:00Z").getTime();
    const now  = new Date(sorted[i]     + "T00:00:00Z").getTime();
    if (now - prev === 86400000) { cur += 1; longest = Math.max(longest, cur); }
    else cur = 1;
  }
  const last = sorted[sorted.length - 1];
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const current = last === today || last === yesterday ? cur : 0;
  return { current, longest };
}

export function computeAnalytics(entries: RevisionHistoryEntry[]): RevisionAnalytics {
  const sessions = entries.length;
  const total_ms = entries.reduce((s, e) => s + e.elapsed_ms, 0);
  const reviewed_items = entries.reduce((s, e) => s + e.reviewed_count, 0);
  const distinct_concepts = new Set(entries.flatMap((e) => e.concept_ids)).size;
  const days = entries.map((e) => dayKey(e.started_at ?? e.ended_at)).filter((d): d is string => !!d);
  const { current, longest } = streaks(days);
  const avg_confidence = sessions
    ? entries.reduce((s, e) => s + e.avg_confidence, 0) / sessions
    : 0;
  const half = Math.max(1, Math.floor(entries.length / 2));
  const early = entries.slice(0, half);
  const late  = entries.slice(-half);
  const avg = (arr: RevisionHistoryEntry[]): number =>
    arr.length ? arr.reduce((s, e) => s + e.avg_confidence, 0) / arr.length : 0;
  const recovery_rate = Math.max(0, avg(late) - avg(early));
  return {
    sessions,
    total_ms,
    avg_confidence,
    reviewed_items,
    distinct_concepts,
    active_days: new Set(days).size,
    current_streak_days: current,
    longest_streak_days: longest,
    retention_index: avg_confidence,
    recovery_rate,
  };
}
