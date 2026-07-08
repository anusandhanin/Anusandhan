// Analytics helpers — reusable by dashboards and Raman Mentor.

import type { ChallengeHistory } from "@/lib/schema/daily-challenge";

export interface ChallengeAnalyticsSummary {
  daily_completion_pct: number;
  average_accuracy: number;
  average_response_time_ms: number;
  subject_accuracy: Record<string, number>;
  topic_accuracy: Record<string, number>;
  difficulty_progression: { date: string; difficulty: string }[];
  streak_history: number[];
  challenge_frequency_per_week: number;
  knowledge_growth_pct: number;
  estimated_improvement_pct: number;
  prediction_confidence: number;
}

export function summarizeHistory(
  history: ChallengeHistory[],
  perTopicAccuracy: Record<string, number> = {},
  perSubjectAccuracy: Record<string, number> = {},
): ChallengeAnalyticsSummary {
  if (history.length === 0) {
    return {
      daily_completion_pct: 0, average_accuracy: 0,
      average_response_time_ms: 0, subject_accuracy: {}, topic_accuracy: {},
      difficulty_progression: [], streak_history: [],
      challenge_frequency_per_week: 0, knowledge_growth_pct: 0,
      estimated_improvement_pct: 0, prediction_confidence: 0.2,
    };
  }
  const completed = history.filter((h) => h.completion_status === "completed");
  const avgAcc =
    completed.reduce((s, h) => s + h.accuracy, 0) / Math.max(completed.length, 1);
  const avgRt =
    completed.reduce((s, h) => s + h.response_time_ms, 0) /
    Math.max(completed.length, 1);

  const first = completed[0]?.accuracy ?? avgAcc;
  const last = completed.at(-1)?.accuracy ?? avgAcc;
  const growth = last - first;

  const weeks = Math.max(
    1,
    (Date.now() - new Date(history[0].date).getTime()) / (7 * 864e5),
  );

  return {
    daily_completion_pct: (completed.length / history.length) * 100,
    average_accuracy: avgAcc,
    average_response_time_ms: avgRt,
    subject_accuracy: perSubjectAccuracy,
    topic_accuracy: perTopicAccuracy,
    difficulty_progression: history.map((h) => ({
      date: h.date, difficulty: h.difficulty,
    })),
    streak_history: history.map((h) => h.streak_delta),
    challenge_frequency_per_week: completed.length / weeks,
    knowledge_growth_pct: growth,
    estimated_improvement_pct: Math.max(0, growth) * 1.2,
    prediction_confidence: Math.min(1, completed.length / 30),
  };
}
