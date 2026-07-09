/**
 * Raman Mentor — Accountability Engine.
 * Tracks completed vs missed goals, builds recovery plans,
 * rewards consistency.
 */
import { publishMentorEvent } from "./mentor-events";

export interface GoalRecord {
  id: string;
  title: string;
  scheduled_for: string; // ISO date
  completed: boolean;
  skipped_reason?: string;
  minutes_estimated?: number;
}

export interface AccountabilityReport {
  completed: number;
  missed: number;
  completion_rate: number; // 0..1
  consecutive_completed: number;
  consecutive_missed: number;
  status: "on-track" | "at-risk" | "recovering" | "off-track";
  recovery_plan: string[];
  rewards: string[];
  next_focus: string;
}

function longestRun(bools: boolean[], target: boolean): number {
  let best = 0, curr = 0;
  for (const b of bools) {
    if (b === target) { curr++; best = Math.max(best, curr); }
    else curr = 0;
  }
  return best;
}

export function evaluateAccountability(input: {
  user_id: string;
  goals: GoalRecord[];
  daily_target_minutes?: number;
}): AccountabilityReport {
  const goals = [...input.goals].sort((a, b) => a.scheduled_for.localeCompare(b.scheduled_for));
  const completed = goals.filter((g) => g.completed).length;
  const missed = goals.length - completed;
  const rate = goals.length ? completed / goals.length : 0;

  const bools = goals.map((g) => g.completed);
  const consecutive_completed = longestRun(bools, true);
  const consecutive_missed = longestRun(bools, false);

  let status: AccountabilityReport["status"] = "on-track";
  if (consecutive_missed >= 5)       status = "off-track";
  else if (consecutive_missed >= 3)  status = "at-risk";
  else if (missed > 0 && rate > 0.6) status = "recovering";

  const recovery_plan: string[] = [];
  if (status === "off-track") {
    recovery_plan.push("Restart with a single 15-min block tomorrow.");
    recovery_plan.push("Drop all optional goals for the next 3 days.");
    recovery_plan.push("Anchor to one non-negotiable habit (revision or flashcards).");
  } else if (status === "at-risk") {
    recovery_plan.push("Halve tomorrow's target — build momentum first.");
    recovery_plan.push("Move highest-priority task to your peak hour.");
  } else if (status === "recovering") {
    recovery_plan.push("Keep the current cadence for 3 more days.");
  }

  const rewards: string[] = [];
  if (consecutive_completed >= 3)  rewards.push("3 completed goals in a row");
  if (consecutive_completed >= 7)  rewards.push("Week-long execution streak");
  if (rate >= 0.9 && goals.length >= 5) rewards.push("90%+ completion this window");

  const missedLast = goals.filter((g) => !g.completed).slice(-1)[0];
  const next_focus = missedLast
    ? `Restart with: ${missedLast.title}`
    : "Advance the highest-priority goal";

  publishMentorEvent({
    user_id: input.user_id,
    name: "mentor.motivation.sent", // reused; dedicated accountability event lands in M6
    payload: { scope: "accountability", status, completion_rate: rate },
  });

  return {
    completed, missed,
    completion_rate: rate,
    consecutive_completed,
    consecutive_missed,
    status,
    recovery_plan,
    rewards,
    next_focus,
  };
}
