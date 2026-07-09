/**
 * Learning Priorities.
 *
 * Ranks the abstract action-buckets ("read", "practice", "revise",
 * "flashcards", "notes", "mock", "raman", "break") using the current
 * profile + signals. Does NOT emit specific actions — that is the
 * responsibility of `learning-recommendations`.
 */

import type { LearningSignals } from "./learning-signals";
import type { LearningProfile } from "./learning-profile";

export type PriorityBucket =
  | "read" | "practice" | "revise" | "flashcards"
  | "notes" | "mock" | "raman" | "break";

export type BucketPriority = {
  bucket: PriorityBucket;
  score: number;              // 0..1
  reasons: string[];
};

const W = {
  weak: 0.28, forgetting: 0.22, exam: 0.18,
  mistakes: 0.12, consistency: 0.1, workload: 0.1,
};

function clamp01(n: number): number { return Math.max(0, Math.min(1, n)); }

export function computePriorities(
  s: LearningSignals, p: LearningProfile,
): BucketPriority[] {
  const daysToExam = s.exam.days_to_exam;
  const examBoost  = typeof daysToExam === "number" ? Math.max(1, 1 + (30 - Math.min(30, daysToExam)) / 30) : 1;
  const workloadHit = s.habits.session_length_min > 90 ? 1 : 0;

  const weakSignal = clamp01(p.weak_concepts.length / 10);
  const forgetSignal = clamp01(p.forgotten_concepts.length / 10);
  const mistakeSignal = clamp01(s.mastery.recent_mistake_concepts.length / 5);
  const consistencyGap = 1 - p.consistency;

  const priorities: BucketPriority[] = [
    {
      bucket: "revise",
      score: forgetSignal * W.forgetting + weakSignal * W.weak * 0.5
        + (s.exam.exam_importance ?? 0.4) * W.exam * examBoost,
      reasons: [
        forgetSignal > 0 ? `${p.forgotten_concepts.length} forgotten concept(s)` : "",
        typeof daysToExam === "number" ? `${daysToExam} day(s) to exam` : "",
      ].filter(Boolean),
    },
    {
      bucket: "practice",
      score: weakSignal * W.weak + mistakeSignal * W.mistakes
        + (1 - p.confidence) * 0.15,
      reasons: [
        weakSignal > 0 ? `${p.weak_concepts.length} weak concept(s)` : "",
        mistakeSignal > 0 ? "recent mistakes to address" : "",
      ].filter(Boolean),
    },
    {
      bucket: "flashcards",
      score: forgetSignal * W.forgetting * 0.7
        + (1 - s.flashcards.accuracy) * 0.15
        + consistencyGap * W.consistency * 0.5,
      reasons: s.flashcards.accuracy < 0.6 ? ["flashcard accuracy below 60%"] : [],
    },
    {
      bucket: "read",
      score: (1 - clamp01(s.reading.sessions_last_7d / 7)) * 0.2
        + (1 - p.confidence) * 0.1,
      reasons: s.reading.sessions_last_7d < 3 ? ["low reading activity"] : [],
    },
    {
      bucket: "notes",
      score: (s.notes.notes_created === 0 ? 0.3 : 0) + (s.reading.highlights_count > 20 ? 0.2 : 0),
      reasons: [],
    },
    {
      bucket: "mock",
      score: (typeof daysToExam === "number" && daysToExam <= 14 ? 0.4 : 0.1)
        + (1 - s.mocks.last_score) * 0.2,
      reasons: typeof daysToExam === "number" && daysToExam <= 14 ? ["mock rehearsal window"] : [],
    },
    {
      bucket: "raman",
      score: (mistakeSignal > 0 ? 0.25 : 0) + (p.confidence < 0.4 ? 0.2 : 0),
      reasons: p.confidence < 0.4 ? ["confidence below 40%"] : [],
    },
    {
      bucket: "break",
      score: workloadHit * W.workload,
      reasons: workloadHit ? ["long session detected"] : [],
    },
  ];

  return priorities
    .map((b) => ({ ...b, score: clamp01(b.score) }))
    .sort((a, b) => b.score - a.score);
}
