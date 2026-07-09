/**
 * Raman Mentor — Monthly Review.
 * Aggregates 4 weekly reviews into a monthly performance snapshot.
 */
import type { WeeklyReview } from "./weekly-review";
import { publishMentorEvent } from "./mentor-events";

export interface MonthlyReview {
  user_id: string;
  window: { start: string; end: string; weeks: number };
  study_hours: number;
  avg_consistency: number;
  chapters_completed: number;
  avg_practice_accuracy: number;
  avg_mock_score: number;
  revision_sessions: number;
  learning_velocity: number;
  improvement_trend: WeeklyReview["improvement_trend"];
  strengths: string[];
  weaknesses: string[];
  achievements: string[];
  productivity_trend: "up" | "flat" | "down";
  goal_achievement: number; // 0..1
  projected_readiness: number; // 0..1
  recommendations: string[];
}

function mean(xs: number[]): number {
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0;
}

function slopeTrend(xs: number[]): "up" | "flat" | "down" {
  if (xs.length < 2) return "flat";
  const d = xs[xs.length - 1] - xs[0];
  if (d > 0.05) return "up";
  if (d < -0.05) return "down";
  return "flat";
}

export function buildMonthlyReview(input: {
  user_id: string;
  weeks: WeeklyReview[];
  achievements?: string[];
  target_hours_per_week?: number;
}): MonthlyReview {
  const weeks = input.weeks;
  const target = input.target_hours_per_week ?? 14;
  const totalHours = weeks.reduce((s, w) => s + w.study_hours, 0);
  const avgConsistency = mean(weeks.map((w) => w.consistency));
  const avgAcc = mean(weeks.map((w) => w.practice_accuracy));
  const avgMock = mean(weeks.map((w) => w.mock_avg_score));
  const chapters = weeks.reduce((s, w) => s + w.chapters_completed, 0);
  const revisions = weeks.reduce((s, w) => s + w.revision_sessions, 0);
  const productivity_trend = slopeTrend(weeks.map((w) => w.focus_score));
  const improvement_trend = slopeTrend(weeks.map((w) => w.practice_accuracy));
  const goal_achievement = Math.min(1, totalHours / (target * Math.max(1, weeks.length)));
  const projected_readiness = Math.min(
    1,
    0.4 * avgAcc + 0.3 * avgMock + 0.2 * avgConsistency + 0.1 * goal_achievement,
  );

  const strengths = Array.from(new Set(weeks.flatMap((w) => w.strengths))).slice(0, 8);
  const weaknesses = Array.from(new Set(weeks.flatMap((w) => w.weaknesses))).slice(0, 8);

  const recommendations: string[] = [];
  if (avgAcc < 0.55) recommendations.push("Shift next month's balance toward weak-topic practice.");
  if (avgConsistency < 0.6) recommendations.push("Lock a fixed daily block; consistency compounds.");
  if (avgMock < 0.5) recommendations.push("Increase mocks to 2 per week for calibration.");
  if (productivity_trend === "down") recommendations.push("Introduce recovery days; focus is trending down.");

  const review: MonthlyReview = {
    user_id: input.user_id,
    window: {
      start: weeks[0]?.window.start ?? new Date().toISOString(),
      end: weeks[weeks.length - 1]?.window.end ?? new Date().toISOString(),
      weeks: weeks.length,
    },
    study_hours: +totalHours.toFixed(2),
    avg_consistency: avgConsistency,
    chapters_completed: chapters,
    avg_practice_accuracy: avgAcc,
    avg_mock_score: avgMock,
    revision_sessions: revisions,
    learning_velocity: mean(weeks.map((w) => w.learning_velocity)),
    improvement_trend,
    strengths,
    weaknesses,
    achievements: input.achievements ?? Array.from(new Set(weeks.flatMap((w) => w.achievements))),
    productivity_trend,
    goal_achievement,
    projected_readiness,
    recommendations,
  };

  publishMentorEvent({
    user_id: input.user_id,
    name: "mentor.review.weekly.ready", // reuse (no dedicated monthly event yet)
    payload: {
      scope: "monthly",
      hours: review.study_hours,
      readiness: review.projected_readiness,
    },
  });

  return review;
}
