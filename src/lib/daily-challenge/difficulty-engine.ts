// Difficulty engine — continuous difficulty score + bucket mapping.
// Consumed by daily-challenge-provider; pure & deterministic.

import type { ChallengeDifficulty } from "@/lib/schema/daily-challenge";

export interface DifficultySignals {
  past_accuracy_pct?: number;      // 0..100
  topic_mastery_pct?: number;      // 0..100
  revision_overdue_days?: number;
  current_streak?: number;
  avg_response_time_ms?: number;   // lower = faster
  self_confidence?: number;        // 0..1
  weak_topic_ratio?: number;       // 0..1
  recent_performance_pct?: number; // 0..100
}

export interface DifficultyProfile {
  score: number; // 0..1
  bucket: ChallengeDifficulty;
  signals: DifficultySignals;
  reasoning: string[];
}

export function computeDifficulty(s: DifficultySignals): DifficultyProfile {
  const reasoning: string[] = [];
  const acc = (s.past_accuracy_pct ?? 50) / 100;
  const mastery = (s.topic_mastery_pct ?? 50) / 100;
  const recent = (s.recent_performance_pct ?? s.past_accuracy_pct ?? 50) / 100;
  const streak = Math.min((s.current_streak ?? 0) / 30, 1);
  const conf = s.self_confidence ?? 0.5;
  const weak = 1 - (s.weak_topic_ratio ?? 0.3);
  const speed = s.avg_response_time_ms
    ? Math.max(0, 1 - s.avg_response_time_ms / 90_000)
    : 0.5;

  let score =
    0.28 * acc +
    0.20 * mastery +
    0.18 * recent +
    0.10 * streak +
    0.08 * conf +
    0.08 * weak +
    0.08 * speed;

  if ((s.revision_overdue_days ?? 0) > 7) {
    score -= 0.1;
    reasoning.push("revision overdue >7d — softened difficulty");
  }
  score = Math.max(0, Math.min(1, score));

  const bucket: ChallengeDifficulty =
    score < 0.25 ? "easy"
    : score < 0.45 ? "easy_plus"
    : score < 0.7 ? "medium"
    : score < 0.9 ? "hard"
    : "boss";

  reasoning.push(`score=${score.toFixed(2)} → ${bucket}`);
  return { score, bucket, signals: s, reasoning };
}
