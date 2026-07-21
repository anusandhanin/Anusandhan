/**
 * Weekly Reflection — Raman's Sunday summary.
 * Deterministic derivation from the unified timeline + mastery diff.
 */
import type { UnifiedTimelineEntry, WeeklyReflection } from "./types";
import type { UnifiedMastery } from "@/lib/rc6";

const DAY = 1000 * 60 * 60 * 24;

function mondayOf(now: number): string {
  const d = new Date(now);
  const dow = (d.getUTCDay() + 6) % 7; // Mon = 0
  d.setUTCDate(d.getUTCDate() - dow);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}

export function buildWeeklyReflection(input: {
  now?: number;
  timeline: UnifiedTimelineEntry[];
  currentMastery: UnifiedMastery[];
  previousMastery?: UnifiedMastery[];
  studyMinutesThisWeek?: number;
  studyMinutesLastWeek?: number;
}): WeeklyReflection {
  const now = input.now ?? Date.now();
  const weekStart = Date.parse(mondayOf(now));
  const inWeek = input.timeline.filter((e) => Date.parse(e.at) >= weekStart);

  const learned = inWeek.filter((e) => e.kind.includes("note") || e.kind.includes("read")).map((e) => e.title).slice(0, 5);
  const revised = inWeek.filter((e) => e.kind.includes("revision") || e.kind.includes("flashcard")).map((e) => e.title).slice(0, 5);

  const prevById = new Map((input.previousMastery ?? []).map((m) => [m.conceptId, m.score]));
  const improved: string[] = [];
  const forgot: string[] = [];
  for (const m of input.currentMastery) {
    const prev = prevById.get(m.conceptId);
    if (prev === undefined) continue;
    if (m.score - prev >= 5) improved.push(m.conceptId);
    if (prev - m.score >= 5) forgot.push(m.conceptId);
  }

  const needsRevisit = input.currentMastery
    .filter((m) => m.score < 55)
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
    .map((m) => m.conceptId);

  const thisMin = input.studyMinutesThisWeek ?? 0;
  const lastMin = input.studyMinutesLastWeek ?? 0;
  const momentum: WeeklyReflection["momentum"] =
    thisMin > lastMin * 1.1 ? "rising" :
    thisMin < lastMin * 0.9 ? "declining" : "steady";

  const ranked = [...input.currentMastery].sort((a, b) => b.score - a.score);
  return {
    weekOf: mondayOf(now),
    learned,
    revised,
    forgot,
    improved,
    needsRevisit,
    studyMinutes: thisMin,
    momentum,
    strongestChapter: ranked[0]?.conceptId,
    weakestChapter: ranked[ranked.length - 1]?.conceptId,
  };
}

export function _weekMs() { return DAY * 7; }
