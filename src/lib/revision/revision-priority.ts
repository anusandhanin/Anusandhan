/**
 * Revision Priority Engine.
 *
 * Deterministic priority scoring for a revision candidate. Blends
 * memory strength / forgetting curve with practice accuracy, revision
 * recency, exam importance, topic weight, mastery and recent mistakes.
 *
 * Storage-agnostic — callers provide signals; this module never touches
 * the Knowledge Graph directly.
 */

export type RevisionSourceKind =
  | "knowledge_graph" | "flashcards" | "notes" | "reader_highlights"
  | "practice_mistakes" | "mock_mistakes" | "daily_mission"
  | "weak_concepts" | "previous_revisions";

export type PrioritySignals = {
  memory_strength?: number;       // 0..1 (higher = stronger)
  retrievability?: number;        // 0..1 from forgetting-curve
  practice_accuracy?: number;     // 0..1
  last_revised_days?: number;     // >=0
  exam_importance?: number;       // 0..1
  topic_weight?: number;          // 0..1
  mastery?: number;               // 0..1
  recent_mistake_count?: number;  // >=0
  days_to_exam?: number;          // >=0
};

export type ScoredCandidate<T> = {
  item: T;
  score: number;
  breakdown: Record<string, number>;
};

const W = {
  forgetting: 0.28,
  accuracy:   0.18,
  recency:    0.14,
  exam:       0.12,
  topic:      0.08,
  mastery:    0.10,
  mistakes:   0.10,
};

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

/** Approximate retrievability from time since last review (Ebbinghaus). */
export function forgettingScore(signals: PrioritySignals): number {
  if (typeof signals.retrievability === "number") return 1 - clamp01(signals.retrievability);
  const days = Math.max(0, signals.last_revised_days ?? 30);
  const strength = clamp01(signals.memory_strength ?? 0.4);
  const halfLife = 1 + strength * 20; // 1..21 days
  const R = Math.exp(-days / halfLife);
  return 1 - R; // higher forgetting => more urgent
}

export function scorePriority(signals: PrioritySignals): {
  score: number; breakdown: Record<string, number>;
} {
  const forgetting = forgettingScore(signals);
  const accuracy   = 1 - clamp01(signals.practice_accuracy ?? 0.5);
  const recency    = clamp01(Math.min(1, (signals.last_revised_days ?? 30) / 30));
  const exam       = clamp01(signals.exam_importance ?? 0.4);
  const topic      = clamp01(signals.topic_weight ?? 0.5);
  const mastery    = 1 - clamp01(signals.mastery ?? 0.5);
  const mistakes   = clamp01(Math.min(1, (signals.recent_mistake_count ?? 0) / 5));

  // Countdown boost: closer to exam => amplify exam + mistakes.
  const days = signals.days_to_exam;
  const countdown = typeof days === "number" ? Math.max(1, 1 + (30 - Math.min(30, days)) / 30) : 1;

  const score =
    forgetting * W.forgetting +
    accuracy   * W.accuracy   +
    recency    * W.recency    +
    exam       * W.exam * countdown +
    topic      * W.topic +
    mastery    * W.mastery +
    mistakes   * W.mistakes;

  return {
    score,
    breakdown: { forgetting, accuracy, recency, exam, topic, mastery, mistakes, countdown },
  };
}

export function rankCandidates<T>(
  candidates: Array<{ item: T; signals: PrioritySignals }>,
): ScoredCandidate<T>[] {
  return candidates
    .map((c) => {
      const s = scorePriority(c.signals);
      return { item: c.item, score: s.score, breakdown: s.breakdown };
    })
    .sort((a, b) => b.score - a.score);
}
