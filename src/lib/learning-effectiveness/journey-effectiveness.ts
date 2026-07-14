/**
 * Journey Effectiveness — aggregate observations produced during a
 * journey run into learning-gain, completion and drop-off metrics.
 * Reads journey memory (ALJE) rather than reindexing anything.
 */

import { getJourneyStats, listJourneyHistory } from "@/lib/learning-journeys";
import type { JourneyEffectiveness } from "./types";
import { listObservations, getJourneyRuns } from "./store";
import { scoreFromObservations } from "./scoring";

export function journeyEffectiveness(
  userId: string, journeyDefinitionId: string,
): JourneyEffectiveness | null {
  const history = listJourneyHistory(userId).filter((j) => j.definitionId === journeyDefinitionId);
  if (history.length === 0) {
    const runs = getJourneyRuns(userId, journeyDefinitionId);
    if (runs.runs === 0) return null;
  }

  const runs = history.length || getJourneyRuns(userId, journeyDefinitionId).runs;
  const completions = history.filter((j) => j.status === "completed").length;
  const abandoned = history.filter((j) => j.status === "abandoned").length;
  const avgDur =
    history.length ? history.reduce((a, j) => a + j.minutesSpent, 0) / history.length : 0;

  const stepAbandonCount = new Map<string, number>();
  let recoveryEvents = 0;
  for (const j of history) {
    if (j.status === "abandoned") {
      const active = j.progress.find((p) => p.status === "active" || p.status === "pending");
      if (active) stepAbandonCount.set(active.stepId, (stepAbandonCount.get(active.stepId) ?? 0) + 1);
    }
    recoveryEvents += j.adaptationsApplied.filter((r) =>
      /recovery|detour|clarif/i.test(r),
    ).length;
  }
  let dropOff: string | undefined;
  let dropOffMax = 0;
  for (const [k, v] of stepAbandonCount) if (v > dropOffMax) { dropOff = k; dropOffMax = v; }

  const observations = history.flatMap((j) =>
    listObservations(userId, { journeyId: j.id }),
  );
  const score = scoreFromObservations(observations);
  const learningGain = score.components;

  return {
    journeyDefinitionId,
    goal: history[0]?.goal ?? "custom",
    runs,
    completions,
    completionRate: runs ? completions / runs : 0,
    averageDurationMin: avgDur,
    interruptionRate: runs ? abandoned / runs : 0,
    recoveryEvents,
    learningGain,
    dropOffStep: dropOff,
    score,
  };
}

export function allJourneyEffectiveness(userId: string): JourneyEffectiveness[] {
  const seen = new Set<string>();
  const items: JourneyEffectiveness[] = [];
  for (const j of listJourneyHistory(userId)) {
    if (seen.has(j.definitionId)) continue;
    seen.add(j.definitionId);
    const e = journeyEffectiveness(userId, j.definitionId);
    if (e) items.push(e);
  }
  return items;
}

export function userJourneySummary(userId: string): {
  started: number; completed: number; completionRate: number; averageMinutes: number;
} {
  const s = getJourneyStats(userId);
  return {
    started: s.started, completed: s.completed,
    completionRate: s.completionRate, averageMinutes: s.averageMinutes,
  };
}
