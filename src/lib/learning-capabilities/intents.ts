/**
 * Universal LearningIntent — generalization of feature-specific intents
 * (e.g. MockLearningIntent). Every capability in the registry consumes
 * the same intent vocabulary so orchestration, recommendations and
 * personalization can reason across features uniformly.
 */

export type LearningIntent =
  | "learn"
  | "read"
  | "understand"
  | "practice"
  | "review"
  | "revise"
  | "memorize"
  | "test"
  | "mock"
  | "assessment"
  | "confidence-check"
  | "weak-topic"
  | "exam-readiness"
  | "daily-mission"
  | "scheduled"
  | "adaptive"
  | "explore"
  | "mentor"
  | "recovery"
  | "reflection"
  | "challenge"
  | "recommendation";

/**
 * Back-compat: MockLearningIntent values map 1:1 into the universal set.
 * Non-mock values (learn, read, memorize, mentor, ...) are additive.
 */
export function fromMockIntent(intent: string | undefined): LearningIntent | undefined {
  if (!intent) return undefined;
  const known: LearningIntent[] = [
    "revision", "practice", "assessment", "weak-topic", "exam-readiness",
    "confidence-check", "daily-mission", "recommendation", "recovery",
    "scheduled", "review",
  ] as unknown as LearningIntent[];
  return known.includes(intent as LearningIntent) ? (intent as LearningIntent) : undefined;
}
