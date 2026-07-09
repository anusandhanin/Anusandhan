/**
 * Learning Recommendations.
 *
 * Turns ranked priority buckets into concrete Next-Best-Actions the
 * Classroom can render. Every action carries a rationale + link hints
 * for downstream engines (Reader, Revision, Practice, etc.).
 */

import type { LearningSignals } from "./learning-signals";
import type { LearningProfile } from "./learning-profile";
import { computePriorities, type BucketPriority, type PriorityBucket } from "./learning-priorities";

export type NextActionKind =
  | "continue-reading" | "review-flashcards" | "practice-weak-topic"
  | "revise-chapter"   | "generate-notes"    | "ask-raman"
  | "attempt-mock"     | "take-break";

export type NextAction = {
  kind: NextActionKind;
  bucket: PriorityBucket;
  title: string;
  rationale: string;
  priority: number;             // 0..1
  estimated_minutes: number;
  concept_ids?: string[];
  target?: { note_id?: string; chapter_id?: string; exam?: string };
};

function actionForBucket(
  b: BucketPriority, s: LearningSignals, p: LearningProfile,
): NextAction {
  const workload = p.preferences.daily_workload_min;
  const rationale = b.reasons.length ? b.reasons.join(" • ") : "based on current learning state";
  switch (b.bucket) {
    case "read":
      return { kind: "continue-reading", bucket: b.bucket, title: "Continue reading where you left off",
        rationale, priority: b.score, estimated_minutes: Math.min(30, workload) };
    case "flashcards":
      return { kind: "review-flashcards", bucket: b.bucket, title: "Review due flashcards",
        rationale, priority: b.score, estimated_minutes: 10,
        concept_ids: p.forgotten_concepts.slice(0, 5) };
    case "practice":
      return { kind: "practice-weak-topic", bucket: b.bucket, title: "Practice a weak topic",
        rationale, priority: b.score, estimated_minutes: Math.min(20, workload / 2),
        concept_ids: p.weak_concepts.slice(0, 3) };
    case "revise":
      return { kind: "revise-chapter", bucket: b.bucket, title: "Revise forgotten concepts",
        rationale, priority: b.score, estimated_minutes: 20,
        concept_ids: p.forgotten_concepts.slice(0, 5),
        target: { exam: s.exam.exam } };
    case "notes":
      return { kind: "generate-notes", bucket: b.bucket, title: "Turn highlights into notes",
        rationale, priority: b.score, estimated_minutes: 15 };
    case "mock":
      return { kind: "attempt-mock", bucket: b.bucket, title: "Attempt a targeted mock",
        rationale, priority: b.score, estimated_minutes: 60, target: { exam: s.exam.exam } };
    case "raman":
      return { kind: "ask-raman", bucket: b.bucket, title: "Ask Raman about a struggling concept",
        rationale, priority: b.score, estimated_minutes: 10,
        concept_ids: s.mastery.recent_mistake_concepts.slice(0, 3) };
    case "break":
      return { kind: "take-break", bucket: b.bucket, title: "Take a short break",
        rationale, priority: b.score, estimated_minutes: 10 };
  }
}

export function recommendNextActions(
  s: LearningSignals, p: LearningProfile, limit = 5,
): NextAction[] {
  const buckets = computePriorities(s, p);
  return buckets.slice(0, limit).map((b) => actionForBucket(b, s, p));
}
