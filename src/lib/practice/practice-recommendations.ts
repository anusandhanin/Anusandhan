/**
 * Practice Recommendations.
 *
 * Turns history + context signals into next-step suggestions surfaced by
 * the Practice workspace / Raman coach. Never modifies the KG — read-only
 * consumer of published events / history entries.
 */

import type { HistoryEntry } from "./practice-history";
import type { PracticeContext } from "./practice-context";
import type { DifficultyLevel, QuestionType } from "./practice-generator";
import { estimateDifficulty } from "./practice-engine";

export type RecommendationKind =
  | "practice-now" | "focus-weak-topic" | "revise-concept"
  | "increase-difficulty" | "reduce-difficulty" | "try-question-type"
  | "review-flashcards" | "consolidate-notes";

export type PracticeRecommendation = {
  kind: RecommendationKind;
  reason: string;
  suggested_types?: QuestionType[];
  suggested_difficulty?: DifficultyLevel;
  concept_ids?: string[];
  priority: number; // 0..1
};

export function recommendNext(input: {
  context: PracticeContext;
  history: HistoryEntry[];
  mastery?: number;
}): PracticeRecommendation[] {
  const recs: PracticeRecommendation[] = [];
  const recent = input.history.slice(-5);
  const avgAcc = recent.length
    ? recent.reduce((s, e) => s + e.accuracy, 0) / recent.length
    : 0.5;
  const velocity = recent.length
    ? recent.reduce((s, e) => s + (e.outcomes.reduce((a, o) => a + o.result.learning_velocity, 0) / (e.outcomes.length || 1)), 0) / recent.length
    : 1;
  const mastery = input.mastery ?? Math.max(0, Math.min(1, avgAcc));
  const suggested = estimateDifficulty({
    historical_accuracy: avgAcc,
    mastery,
    review_success_rate: avgAcc,
    learning_velocity: velocity,
  });

  if (input.context.weak_topics.length) {
    recs.push({
      kind: "focus-weak-topic",
      reason: `You have ${input.context.weak_topics.length} weak topic(s) flagged.`,
      concept_ids: input.context.concept_ids.slice(0, 3),
      suggested_difficulty: "medium",
      priority: 0.9,
    });
  }
  if (avgAcc >= 0.85) {
    recs.push({
      kind: "increase-difficulty",
      reason: "Rolling accuracy is high — step up the challenge.",
      suggested_difficulty: suggested,
      priority: 0.7,
    });
  } else if (avgAcc <= 0.4 && recent.length) {
    recs.push({
      kind: "reduce-difficulty",
      reason: "Accuracy is low — build confidence with easier problems.",
      suggested_difficulty: "easy",
      priority: 0.8,
    });
    recs.push({
      kind: "review-flashcards",
      reason: "Reinforce fundamentals before more practice.",
      priority: 0.6,
    });
  }
  if (input.context.recent_mistakes.length) {
    recs.push({
      kind: "revise-concept",
      reason: "Address the concepts behind recent mistakes.",
      concept_ids: input.context.concept_ids.slice(0, 2),
      priority: 0.75,
    });
  }
  if (!recs.length) {
    recs.push({
      kind: "practice-now",
      reason: "Warm up with a quick mixed set.",
      suggested_difficulty: suggested,
      suggested_types: ["mcq", "numerical", "true_false"],
      priority: 0.5,
    });
  }
  return recs.sort((a, b) => b.priority - a.priority);
}
