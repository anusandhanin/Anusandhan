/**
 * Revision intelligence — thin adapter over the existing SM-2 style engine
 * used by Flashcards V4/V5. This module speaks in `MasterySnapshot` so
 * infographics can drive review scheduling without importing the flashcard
 * package directly.
 */

import type {
  InfographicArtifact,
  MasterySnapshot,
  RevisionStatus,
} from "../learning/artifact";

export type ReviewGrade = 0 | 1 | 2 | 3 | 4 | 5;

export interface ReviewEvent {
  grade: ReviewGrade;
  quizAccuracy?: number;
  flashcardRetention?: number;
  durationSec?: number;
  at?: string;
}

function statusFromScore(score: number): RevisionStatus {
  if (score >= 0.9) return "mastered";
  if (score >= 0.75) return "almost-mastered";
  if (score >= 0.5) return "practicing";
  if (score >= 0.25) return "weak";
  return "forgotten";
}

function nextInterval(prev: MasterySnapshot, grade: ReviewGrade): number {
  // Simplified SM-2. Real engine lives in src/lib/flashcards/*; this
  // adapter is stable enough for infographic-level scheduling.
  const base = Math.max(1, prev.revisionCount);
  if (grade < 3) return 1;
  if (grade === 3) return Math.round(base * 1.5);
  if (grade === 4) return Math.round(base * 2.2);
  return Math.round(base * 2.8);
}

export function applyReview(
  snapshot: MasterySnapshot,
  event: ReviewEvent,
): MasterySnapshot {
  const at = event.at ?? new Date().toISOString();
  const delta = (event.grade - 2.5) * 0.12;
  const score = Math.max(0, Math.min(1, snapshot.score + delta));
  const intervalDays = nextInterval(snapshot, event.grade);
  const next = new Date(at);
  next.setDate(next.getDate() + intervalDays);
  return {
    ...snapshot,
    score,
    confidence: Math.max(0, Math.min(1, (snapshot.confidence + score) / 2)),
    quizAccuracy: event.quizAccuracy ?? snapshot.quizAccuracy,
    flashcardRetention: event.flashcardRetention ?? snapshot.flashcardRetention,
    status: statusFromScore(score),
    lastReviewedAt: at,
    nextReviewAt: next.toISOString(),
    revisionCount: snapshot.revisionCount + 1,
    studyDurationSec: snapshot.studyDurationSec + (event.durationSec ?? 0),
  };
}

export function markOpened(snapshot: MasterySnapshot, durationSec = 0): MasterySnapshot {
  return {
    ...snapshot,
    timesOpened: snapshot.timesOpened + 1,
    studyDurationSec: snapshot.studyDurationSec + durationSec,
  };
}

export type RevisionBucket =
  | "review-today"
  | "forgotten"
  | "weak"
  | "strong"
  | "needs-practice"
  | "almost-mastered"
  | "mastered";

export function bucketFor(artifact: InfographicArtifact, now = new Date()): RevisionBucket {
  const m = artifact.mastery;
  if (m.nextReviewAt && new Date(m.nextReviewAt) <= now) return "review-today";
  switch (m.status) {
    case "forgotten": return "forgotten";
    case "weak": return "weak";
    case "practicing": return "needs-practice";
    case "almost-mastered": return "almost-mastered";
    case "mastered": return "mastered";
    default: return "needs-practice";
  }
}

export function partitionByBucket(
  artifacts: InfographicArtifact[],
): Record<RevisionBucket, InfographicArtifact[]> {
  const out: Record<RevisionBucket, InfographicArtifact[]> = {
    "review-today": [], forgotten: [], weak: [], strong: [],
    "needs-practice": [], "almost-mastered": [], mastered: [],
  };
  for (const a of artifacts) out[bucketFor(a)].push(a);
  return out;
}
