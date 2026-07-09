import type { RetrievalMode, ScoringWeights } from "./types";

/** Baseline weights — sum of positive weights is normalized in scoring. */
export const DEFAULT_WEIGHTS: ScoringWeights = {
  blueprint_match: 1.4,
  difficulty_match: 1.1,
  topic_match: 1.2,
  knowledge_coverage: 1.0,
  learning_value: 1.0,
  quality: 0.9,
  pyq_importance: 0.8,
  novelty: 0.6,
  revision_benefit: 0.6,
  time_fit: 0.5,
  confidence: 0.5,
  adaptive_relevance: 1.0,
  question_health: 0.4,
  weak_topic_bonus: 0.8,
  recent_mistake_bonus: 0.7,
  duplicate_penalty: 1.5,
  repeat_concept_penalty: 0.6,
  recently_attempted_penalty: 1.0,
};

const MODE_OVERRIDES: Partial<Record<RetrievalMode, Partial<ScoringWeights>>> = {
  revision: {
    revision_benefit: 1.4,
    weak_topic_bonus: 1.2,
    recent_mistake_bonus: 1.1,
    novelty: 0.3,
  },
  adaptive: {
    adaptive_relevance: 1.6,
    weak_topic_bonus: 1.1,
    difficulty_match: 1.3,
  },
  simulation: {
    blueprint_match: 1.6,
    pyq_importance: 1.2,
    novelty: 0.4,
    adaptive_relevance: 0.6,
  },
  daily_quiz: {
    novelty: 1.0,
    quality: 1.1,
    adaptive_relevance: 0.8,
  },
  practice: {
    learning_value: 1.2,
    topic_match: 1.3,
  },
  tutor: {
    learning_value: 1.4,
    knowledge_coverage: 1.2,
  },
  mock: {},
};

export function resolveWeights(
  mode: RetrievalMode,
  overrides?: Partial<ScoringWeights>,
): ScoringWeights {
  return {
    ...DEFAULT_WEIGHTS,
    ...(MODE_OVERRIDES[mode] ?? {}),
    ...(overrides ?? {}),
  };
}
