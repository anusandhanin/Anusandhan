// Mission analytics helpers.

import type { MissionHistory, MissionAnalytics } from "@/lib/schema/daily-mission";

export function summarizeMissionHistory(
  history: MissionHistory[],
): MissionAnalytics {
  if (history.length === 0) {
    return {
      completion_rate: 0,
      avg_completion_time_min: 0,
      task_completion: {},
      most_skipped_tasks: [],
      weakest_areas: [],
      strongest_areas: [],
      daily_consistency_pct: 0,
      weekly_consistency_pct: 0,
      knowledge_growth_pct: 0,
      mission_effectiveness: 0,
    };
  }

  const rate =
    history.reduce((s, h) => s + h.completion_rate, 0) / history.length;
  const avgTime =
    history.reduce((s, h) => s + h.time_spent_min, 0) / history.length;

  const taskCompletion: Record<string, number> = {};
  const skipCounts: Record<string, number> = {};
  for (const h of history) {
    for (const t of h.tasks) {
      if (t.status === "completed")
        taskCompletion[t.type] = (taskCompletion[t.type] ?? 0) + 1;
      if (t.status === "skipped")
        skipCounts[t.type] = (skipCounts[t.type] ?? 0) + 1;
    }
  }
  const most_skipped = Object.entries(skipCounts)
    .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);

  const daily = (history.slice(-7).length / 7) * 100;
  const weekly = Math.min(100, (history.length / 30) * 100);

  const first = history[0]?.accuracy_pct ?? rate;
  const last = history.at(-1)?.accuracy_pct ?? rate;
  const growth = (last ?? 0) - (first ?? 0);

  return {
    completion_rate: rate,
    avg_completion_time_min: avgTime,
    task_completion: taskCompletion,
    most_skipped_tasks: most_skipped,
    weakest_areas: [],
    strongest_areas: [],
    daily_consistency_pct: daily,
    weekly_consistency_pct: weekly,
    knowledge_growth_pct: growth,
    mission_effectiveness: Math.min(1, rate / 100),
  };
}
