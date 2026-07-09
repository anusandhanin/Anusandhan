/**
 * Raman Mentor — Weekly Review.
 * Pure aggregator over a window of LearningSignals snapshots.
 * Never mutates the KG.
 */
import type { LearningSignals } from "@/lib/learning-intelligence";
import { publishMentorEvent } from "./mentor-events";

export interface WeeklyReview {
  user_id: string;
  window: { start: string; end: string; days: number };
  study_hours: number;
  consistency: number;      // 0..1  fraction of days with any activity
  chapters_completed: number;
  flashcards_mastered: number;
  practice_accuracy: number;
  mock_avg_score: number;
  revision_sessions: number;
  strengths: string[];
  weaknesses: string[];
  achievements: string[];
  learning_velocity: number;
  improvement_trend: "up" | "flat" | "down";
  missed_goals: number;
  focus_score: number;
  recommendations: string[];
}

const MIN_MIN_PER_HOUR = 60;

function trend(prev: number, curr: number): WeeklyReview["improvement_trend"] {
  const d = curr - prev;
  if (d > 0.05) return "up";
  if (d < -0.05) return "down";
  return "flat";
}

export interface ReviewWindowInput {
  user_id: string;
  snapshots: LearningSignals[]; // ordered oldest -> newest, up to N per day
  prev_snapshots?: LearningSignals[];
  days?: number;
  missed_goals?: number;
  chapters_completed?: number;
  achievements?: string[];
}

export function buildWeeklyReview(input: ReviewWindowInput): WeeklyReview {
  const days = input.days ?? 7;
  const snaps = input.snapshots;
  const latest = snaps[snaps.length - 1];
  const earliest = snaps[0];

  const totalMin = snaps.reduce((s, x) => s + (x.habits.session_length_min || 0), 0);
  const study_hours = +(totalMin / MIN_MIN_PER_HOUR).toFixed(2);
  const activeDays = new Set(snaps
    .filter((s) => s.habits.session_length_min > 0 || s.practice.questions_answered > 0)
    .map((s) => s.captured_at.slice(0, 10))).size;

  const flashcards_mastered = latest ? latest.flashcards.reviews : 0;
  const practice_accuracy = latest ? latest.practice.accuracy : 0;
  const mock_avg_score = latest
    ? (latest.mocks.best_score + latest.mocks.last_score) / 2
    : 0;
  const revision_sessions = snaps.reduce((s, x) => s + x.revision.sessions, 0);

  const strengths = latest ? latest.mastery.mastered_concepts.slice(0, 5) : [];
  const weaknesses = latest ? latest.mastery.weak_concepts.slice(0, 5) : [];

  const prevLatest = input.prev_snapshots?.[input.prev_snapshots.length - 1];
  const improvement_trend = trend(
    prevLatest?.practice.accuracy ?? practice_accuracy,
    practice_accuracy,
  );

  const learning_velocity = latest?.habits.learning_velocity ?? 0;
  const focus_score = Math.min(
    1,
    (earliest && latest
      ? (latest.habits.session_length_min - earliest.habits.session_length_min + 60) / 120
      : 0.5),
  );

  const recommendations: string[] = [];
  if (practice_accuracy < 0.5) recommendations.push("Increase targeted practice for weak concepts.");
  if (revision_sessions < 3) recommendations.push("Add two more revision sessions next week.");
  if (activeDays < days - 2) recommendations.push("Protect a 20-min minimum block on quiet days.");
  if (mock_avg_score < 0.5) recommendations.push("Schedule one sectional mock to rebuild rhythm.");

  const review: WeeklyReview = {
    user_id: input.user_id,
    window: {
      start: earliest?.captured_at ?? new Date().toISOString(),
      end: latest?.captured_at ?? new Date().toISOString(),
      days,
    },
    study_hours,
    consistency: Math.min(1, activeDays / days),
    chapters_completed: input.chapters_completed ?? 0,
    flashcards_mastered,
    practice_accuracy,
    mock_avg_score,
    revision_sessions,
    strengths,
    weaknesses,
    achievements: input.achievements ?? [],
    learning_velocity,
    improvement_trend,
    missed_goals: input.missed_goals ?? 0,
    focus_score,
    recommendations,
  };

  publishMentorEvent({
    user_id: input.user_id,
    name: "mentor.review.weekly.ready",
    payload: { hours: study_hours, trend: improvement_trend },
  });

  return review;
}
