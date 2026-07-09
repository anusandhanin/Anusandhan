/**
 * Raman Mentor — Burnout Detector.
 * Signals: reduced hours, skipped sessions, declining accuracy,
 * late-night studying, long inactivity, repeated postponements.
 */
import { publishMentorEvent } from "./mentor-events";
import type { LearningSignals } from "@/lib/learning-intelligence";

export type BurnoutLevel = "none" | "mild" | "elevated" | "high";

export interface BurnoutSignals {
  hours_drop: boolean;
  skipped_sessions: boolean;
  accuracy_decline: boolean;
  late_night: boolean;
  long_inactivity: boolean;
  postponements: boolean;
}

export interface BurnoutReport {
  level: BurnoutLevel;
  score: number; // 0..1
  triggered: (keyof BurnoutSignals)[];
  reasons: string[];
  recovery_plan: {
    lighter_schedule: boolean;
    extra_breaks: boolean;
    workload_reduction_pct: number;
    focus_switch: "revision" | "reading" | "rest";
    suggested_hours: number;
  };
  suggestion: string;
}

export interface BurnoutInput {
  user_id: string;
  current: LearningSignals;
  previous?: LearningSignals;
  days_since_last_session?: number;
  skipped_sessions_last_7d?: number;
  postponed_tasks_last_7d?: number;
  late_night_sessions_last_7d?: number;
}

function pctChange(prev: number, curr: number): number {
  if (prev <= 0) return 0;
  return (curr - prev) / prev;
}

export function detectBurnout(input: BurnoutInput): BurnoutReport {
  const { current, previous } = input;
  const s: BurnoutSignals = {
    hours_drop:       previous ? pctChange(previous.habits.session_length_min, current.habits.session_length_min) < -0.3 : false,
    skipped_sessions: (input.skipped_sessions_last_7d ?? 0) >= 3,
    accuracy_decline: previous ? current.practice.accuracy < previous.practice.accuracy - 0.1 : false,
    late_night:       (input.late_night_sessions_last_7d ?? 0) >= 3,
    long_inactivity:  (input.days_since_last_session ?? 0) >= 3,
    postponements:    (input.postponed_tasks_last_7d ?? 0) >= 5,
  };

  const triggered = (Object.keys(s) as (keyof BurnoutSignals)[]).filter((k) => s[k]);
  const score = Math.min(1, triggered.length / 6);

  let level: BurnoutLevel = "none";
  if (triggered.length === 1)      level = "mild";
  else if (triggered.length === 2) level = "elevated";
  else if (triggered.length >= 3)  level = "high";

  const reasonMap: Record<keyof BurnoutSignals, string> = {
    hours_drop:       "Study hours dropped >30%",
    skipped_sessions: "3+ skipped sessions this week",
    accuracy_decline: "Practice accuracy declining",
    late_night:       "Frequent late-night sessions",
    long_inactivity:  "3+ days without a session",
    postponements:    "5+ tasks postponed this week",
  };
  const reasons = triggered.map((k) => reasonMap[k]);

  const recovery_plan: BurnoutReport["recovery_plan"] = {
    lighter_schedule: level !== "none",
    extra_breaks:     level === "elevated" || level === "high",
    workload_reduction_pct: level === "high" ? 50 : level === "elevated" ? 30 : level === "mild" ? 15 : 0,
    focus_switch:     level === "high" ? "rest" : level === "elevated" ? "revision" : "reading",
    suggested_hours:  level === "high" ? 1 : level === "elevated" ? 2 : 3,
  };

  const suggestion =
    level === "high"     ? "Take a recovery day. Only light revision — protect sleep." :
    level === "elevated" ? "Cut workload ~30% and switch to revision-heavy sessions." :
    level === "mild"     ? "Trim low-value tasks; keep one deep block." :
                           "Cadence is healthy — keep going.";

  const report: BurnoutReport = { level, score, triggered, reasons, recovery_plan, suggestion };

  if (level !== "none") {
    publishMentorEvent({
      user_id: input.user_id,
      name: "mentor.burnout.detected",
      payload: { level, score, triggered },
    });
  }

  return report;
}
