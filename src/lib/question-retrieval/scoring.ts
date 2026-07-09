import type {
  CandidateScores,
  DifficultyLevel,
  QuestionCandidate,
  RetrievalRequest,
  ScoredCandidate,
  ScoringWeights,
} from "./types";

const DIFFICULTY_INDEX: Record<DifficultyLevel, number> = {
  easy: 0,
  medium: 1,
  hard: 2,
  expert: 3,
};

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function targetDifficulty(request: RetrievalRequest): number {
  const dist = request.blueprint.difficulty_distribution;
  if (!dist) return 1; // medium default
  const total = (dist.easy ?? 0) + (dist.medium ?? 0) + (dist.hard ?? 0) + (dist.expert ?? 0);
  if (total <= 0) return 1;
  return (
    ((dist.easy ?? 0) * 0 +
      (dist.medium ?? 0) * 1 +
      (dist.hard ?? 0) * 2 +
      (dist.expert ?? 0) * 3) /
    total
  );
}

function daysSince(iso?: string | null): number {
  if (!iso) return 9999;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return 9999;
  return Math.max(0, (Date.now() - t) / 86_400_000);
}

/** Score a single candidate. Deterministic; no I/O. */
export function scoreCandidate(
  q: QuestionCandidate,
  request: RetrievalRequest,
  weights: ScoringWeights,
): ScoredCandidate {
  const { blueprint, learner } = request;
  const reasons: string[] = [];

  // Blueprint match — subject/topic/type/marks alignment
  let bp = 0;
  let bpTerms = 0;
  if (blueprint.subject_distribution && q.subject) {
    bpTerms++;
    bp += (blueprint.subject_distribution[q.subject] ?? 0) > 0 ? 1 : 0.2;
  }
  if (blueprint.question_type_distribution) {
    bpTerms++;
    bp += (blueprint.question_type_distribution[q.question_type] ?? 0) > 0 ? 1 : 0.1;
  }
  const bpMatch = bpTerms ? bp / bpTerms : 0.6;

  // Difficulty match — distance from blueprint target
  const tgt = targetDifficulty(request);
  const diffMatch = clamp01(1 - Math.abs(DIFFICULTY_INDEX[q.difficulty] - tgt) / 3);

  // Topic match
  let topicMatch = 0.5;
  if (q.topic && blueprint.topic_distribution) {
    const w = blueprint.topic_distribution[q.topic] ?? 0;
    topicMatch = clamp01(w > 0 ? 0.6 + Math.min(0.4, w / 100) : 0.2);
  }
  if (q.topic && blueprint.mandatory_topics?.includes(q.topic)) {
    topicMatch = 1;
    reasons.push(`mandatory topic: ${q.topic}`);
  }

  // Knowledge coverage — count of concepts touched (log-scaled)
  const conceptCount = q.concept_ids?.length ?? 0;
  const knowledgeCoverage = clamp01(Math.log2(1 + conceptCount) / 3);

  // Quality / health / confidence
  const quality = clamp01((q.quality_score ?? 60) / 100);
  const health = q.approval_status === "approved" ? 1 : q.approval_status === "review" ? 0.6 : 0.2;
  const confidence = clamp01(0.4 + quality * 0.6);

  // PYQ importance
  const pyqImportance = q.is_pyq ? 1 : 0.3;

  // Novelty — inverse of usage
  const usage = q.usage_count ?? 0;
  const novelty = clamp01(1 - Math.log2(1 + usage) / 6);

  // Revision benefit — recency-based decay
  const days = daysSince(q.last_used_at);
  const revisionBenefit = clamp01(days > 30 ? 1 : days / 30);

  // Time fit — closeness to blueprint's per-question budget
  let timeFit = 0.7;
  if (blueprint.duration_minutes && blueprint.total_questions) {
    const budget = (blueprint.duration_minutes * 60) / blueprint.total_questions;
    const est = q.estimated_time_seconds ?? budget;
    timeFit = clamp01(1 - Math.abs(est - budget) / Math.max(budget, 1));
  }

  // Learning value — heuristic blend
  const learningValue = clamp01(
    knowledgeCoverage * 0.4 + quality * 0.3 + diffMatch * 0.3,
  );

  // Adaptive relevance — learner-aware
  let adaptive = 0.5;
  if (learner) {
    const weakTopic = q.topic && learner.weak_topics?.includes(q.topic);
    const weakConcept = q.concept_ids?.some((c) => learner.weak_concepts?.includes(c));
    const mistake = learner.recent_mistake_ids?.includes(q.id);
    const revision = learner.revision_queue_ids?.includes(q.id);
    adaptive = clamp01(
      0.3 +
        (weakTopic ? 0.3 : 0) +
        (weakConcept ? 0.2 : 0) +
        (mistake ? 0.15 : 0) +
        (revision ? 0.15 : 0),
    );
    if (weakTopic) reasons.push(`addresses weak topic: ${q.topic}`);
    if (mistake) reasons.push("revisits recent mistake");
  }

  // Bonuses / penalties
  const weakBonus =
    q.topic && learner?.weak_topics?.includes(q.topic) ? weights.weak_topic_bonus : 0;
  const mistakeBonus = learner?.recent_mistake_ids?.includes(q.id)
    ? weights.recent_mistake_bonus
    : 0;
  const recentlyAttemptedPenalty = learner?.recently_attempted_ids?.includes(q.id)
    ? weights.recently_attempted_penalty
    : 0;

  const dims: CandidateScores = {
    blueprint_match: bpMatch,
    difficulty_match: diffMatch,
    topic_match: topicMatch,
    knowledge_coverage: knowledgeCoverage,
    learning_value: learningValue,
    quality,
    pyq_importance: pyqImportance,
    novelty,
    revision_benefit: revisionBenefit,
    time_fit: timeFit,
    confidence,
    adaptive_relevance: adaptive,
    question_health: health,
    weighted: 0,
  };

  const positive =
    dims.blueprint_match * weights.blueprint_match +
    dims.difficulty_match * weights.difficulty_match +
    dims.topic_match * weights.topic_match +
    dims.knowledge_coverage * weights.knowledge_coverage +
    dims.learning_value * weights.learning_value +
    dims.quality * weights.quality +
    dims.pyq_importance * weights.pyq_importance +
    dims.novelty * weights.novelty +
    dims.revision_benefit * weights.revision_benefit +
    dims.time_fit * weights.time_fit +
    dims.confidence * weights.confidence +
    dims.adaptive_relevance * weights.adaptive_relevance +
    dims.question_health * weights.question_health +
    weakBonus +
    mistakeBonus;

  const positiveWeightSum =
    weights.blueprint_match +
    weights.difficulty_match +
    weights.topic_match +
    weights.knowledge_coverage +
    weights.learning_value +
    weights.quality +
    weights.pyq_importance +
    weights.novelty +
    weights.revision_benefit +
    weights.time_fit +
    weights.confidence +
    weights.adaptive_relevance +
    weights.question_health +
    weights.weak_topic_bonus +
    weights.recent_mistake_bonus;

  const normalized = positive / Math.max(positiveWeightSum, 1);
  dims.weighted = clamp01(normalized - recentlyAttemptedPenalty * 0.1);

  return { candidate: q, scores: dims, reasons };
}

export function scoreAll(
  candidates: QuestionCandidate[],
  request: RetrievalRequest,
  weights: ScoringWeights,
): ScoredCandidate[] {
  return candidates.map((q) => scoreCandidate(q, request, weights));
}
