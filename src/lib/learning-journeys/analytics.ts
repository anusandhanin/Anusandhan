/**
 * Journey Analytics — reads existing journey memory + events; does not
 * duplicate any capability metric.
 */

import { getJourneyStats, listJourneyHistory } from "./memory";
import type { JourneyGoal } from "./types";

export interface JourneyAnalyticsSnapshot {
  started: number;
  completed: number;
  abandoned: number;
  paused: number;
  completionRate: number;
  averageMinutes: number;
  flowQuality: number;
  contextSwitches: number;
  recoveryRate: number;
  byGoal: Array<{ goal: JourneyGoal; count: number; completed: number; rate: number }>;
}

export function getJourneyAnalytics(userId: string): JourneyAnalyticsSnapshot {
  const stats = getJourneyStats(userId);
  const history = listJourneyHistory(userId);

  let contextSwitches = 0;
  let adaptations = 0;
  for (const j of history) {
    for (let i = 1; i < j.progress.length; i++) {
      if (j.progress[i].status === "skipped" && j.progress[i - 1].status === "completed") contextSwitches += 1;
    }
    adaptations += j.adaptationsApplied.length;
  }

  const completedRecovery = history.filter((j) => j.goal === "recovery" && j.status === "completed").length;
  const totalRecovery = history.filter((j) => j.goal === "recovery").length;
  const recoveryRate = totalRecovery ? completedRecovery / totalRecovery : 0;

  const flowQuality = Math.max(0, Math.min(1,
    stats.completionRate * 0.7 + (1 - Math.min(1, adaptations / Math.max(1, stats.started * 3))) * 0.3,
  ));

  const goals: JourneyGoal[] = Array.from(new Set([
    ...Object.keys(stats.countsByGoal),
    ...Object.keys(stats.successByGoal),
  ])) as JourneyGoal[];

  const byGoal = goals.map((g) => {
    const count = stats.countsByGoal[g] ?? 0;
    const completed = stats.successByGoal[g] ?? 0;
    return { goal: g, count, completed, rate: count ? completed / count : 0 };
  });

  return {
    started: stats.started,
    completed: stats.completed,
    abandoned: stats.abandoned,
    paused: stats.paused,
    completionRate: stats.completionRate,
    averageMinutes: stats.averageMinutes,
    flowQuality,
    contextSwitches,
    recoveryRate,
    byGoal,
  };
}
