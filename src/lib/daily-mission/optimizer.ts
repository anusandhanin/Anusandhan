// Mission optimizer — balances a task mix within a time budget.

import type {
  MissionTask, MissionDifficulty, MissionPriority,
} from "@/lib/schema/daily-mission";

export interface OptimizeInput {
  candidates: MissionTask[];
  budget_min: number;
  min_tasks?: number;
  max_tasks?: number;
}

const PRIORITY_WEIGHT: Record<MissionPriority, number> = {
  critical: 4, high: 3, medium: 2, low: 1,
};

const DIFF_ORDER: Record<MissionDifficulty, number> = {
  easy: 0, easy_plus: 1, medium: 2, hard: 3, boss: 4,
};

/**
 * Greedy knapsack: sort by priority × reward_multiplier / minutes,
 * pack while respecting budget and category balance (avoid all-hard /
 * all-easy runs and avoid two consecutive identical task types).
 */
export function optimizeTasks(input: OptimizeInput): MissionTask[] {
  const { candidates, budget_min } = input;
  const min_tasks = input.min_tasks ?? 3;
  const max_tasks = input.max_tasks ?? 8;

  const ranked = [...candidates].sort((a, b) => {
    const sa =
      (PRIORITY_WEIGHT[a.priority] * a.reward_multiplier) /
      Math.max(a.estimated_minutes, 1);
    const sb =
      (PRIORITY_WEIGHT[b.priority] * b.reward_multiplier) /
      Math.max(b.estimated_minutes, 1);
    return sb - sa;
  });

  const picked: MissionTask[] = [];
  const seenTypes = new Map<string, number>();
  let used = 0;
  let diffSum = 0;

  for (const t of ranked) {
    if (picked.length >= max_tasks) break;
    if (used + t.estimated_minutes > budget_min * 1.05) continue;
    const seen = seenTypes.get(t.type) ?? 0;
    if (seen >= 2) continue; // avoid repetition
    picked.push(t);
    seenTypes.set(t.type, seen + 1);
    used += t.estimated_minutes;
    diffSum += DIFF_ORDER[t.difficulty];
  }

  // Ensure we hit min_tasks with lightweight fillers if under-packed.
  if (picked.length < min_tasks) {
    for (const t of ranked) {
      if (picked.length >= min_tasks) break;
      if (picked.includes(t)) continue;
      picked.push(t);
      used += t.estimated_minutes;
    }
  }

  // Difficulty balance: if avg > hard, downshift one hard→medium candidate.
  const avgDiff = diffSum / Math.max(picked.length, 1);
  if (avgDiff >= 3) {
    const idx = picked.findIndex((t) => DIFF_ORDER[t.difficulty] >= 3);
    if (idx >= 0) picked[idx] = { ...picked[idx], difficulty: "medium" };
  }

  // Interleave so identical types are not adjacent.
  return interleave(picked);
}

function interleave(tasks: MissionTask[]): MissionTask[] {
  const out: MissionTask[] = [];
  const buckets = new Map<string, MissionTask[]>();
  for (const t of tasks) {
    if (!buckets.has(t.type)) buckets.set(t.type, []);
    buckets.get(t.type)!.push(t);
  }
  while (out.length < tasks.length) {
    for (const list of buckets.values()) {
      const next = list.shift();
      if (next) out.push(next);
    }
  }
  return out;
}
