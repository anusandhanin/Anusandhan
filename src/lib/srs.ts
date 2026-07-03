// SM-2 spaced repetition algorithm (Anki-style)
// Grades: 0=again, 1=hard, 2=good, 3=easy

export type SrsGrade = "again" | "hard" | "good" | "easy";

export interface SrsState {
  ease: number;          // ease factor (min 1.3)
  interval_days: number; // current interval in days
  repetitions: number;   // consecutive successful reviews
  stability?: number;    // FSRS-lite: durability in days (memory half-life)
  difficulty?: number;   // FSRS-lite: 1 (easy) .. 10 (hard)
}

export interface SrsResult extends SrsState {
  next_review_at: string; // ISO
  level: "learning" | "reviewing" | "mastered";
  status: "again" | "hard" | "good" | "easy";
  correct: 0 | 1;
  stability: number;
  difficulty: number;
  retention: number;      // predicted retention right before this review
}

const DAY_MS = 86_400_000;
const MIN_EASE = 1.3;

/** Apply SM-2 update to the prior state given a grade. */
export function reviewSrs(prior: Partial<SrsState> | null | undefined, grade: SrsGrade): SrsResult {
  const ease = Math.max(MIN_EASE, Number(prior?.ease ?? 2.5));
  const reps = Math.max(0, Number(prior?.repetitions ?? 0));
  const prevInterval = Math.max(0, Number(prior?.interval_days ?? 0));

  // Quality mapping used by SM-2 (0..5)
  const q = grade === "again" ? 1 : grade === "hard" ? 3 : grade === "good" ? 4 : 5;

  let nextEase = ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (nextEase < MIN_EASE) nextEase = MIN_EASE;

  let nextReps: number;
  let nextInterval: number;

  if (grade === "again") {
    nextReps = 0;
    nextInterval = 0; // review again in ~10 minutes; we treat as "today"
  } else if (reps === 0) {
    nextReps = 1;
    nextInterval = grade === "hard" ? 1 : grade === "good" ? 1 : 3;
  } else if (reps === 1) {
    nextReps = 2;
    nextInterval = grade === "hard" ? 3 : grade === "good" ? 4 : 6;
  } else {
    nextReps = reps + 1;
    const factor = grade === "hard" ? 1.2 : grade === "easy" ? nextEase * 1.3 : nextEase;
    nextInterval = Math.max(1, Math.round(prevInterval * factor));
  }

  // Cap at 1 year to keep numbers sane.
  nextInterval = Math.min(nextInterval, 365);

  const nextAt = new Date(Date.now() + Math.max(0, nextInterval) * DAY_MS).toISOString();

  const level: SrsResult["level"] =
    grade === "again" ? "learning" :
    nextReps >= 5 && nextInterval >= 21 ? "mastered" :
    nextReps >= 2 ? "reviewing" : "learning";

  return {
    ease: Number(nextEase.toFixed(3)),
    interval_days: nextInterval,
    repetitions: nextReps,
    next_review_at: nextAt,
    level,
    status: grade,
    correct: grade === "again" ? 0 : 1,
  };
}

/** Retention estimate for a card given its state (rough exponential forgetting curve). */
export function estimateRetention(state: Partial<SrsState> & { last_reviewed_at?: string | null }): number {
  if (!state.last_reviewed_at) return 0;
  const elapsedDays = (Date.now() - +new Date(state.last_reviewed_at)) / DAY_MS;
  const stability = Math.max(1, Number(state.interval_days ?? 1));
  return Math.max(0, Math.min(1, Math.exp(-elapsedDays / stability)));
}

/** True if the card is due for review now. */
export function isDue(nextReviewAt: string | null | undefined): boolean {
  if (!nextReviewAt) return true; // never reviewed
  return +new Date(nextReviewAt) <= Date.now();
}
