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
export function reviewSrs(
  prior: (Partial<SrsState> & { last_reviewed_at?: string | null }) | null | undefined,
  grade: SrsGrade,
): SrsResult {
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

  // ---------- FSRS-lite: stability & difficulty ----------
  const priorStability = Math.max(0.1, Number(prior?.stability ?? Math.max(1, prevInterval || 1)));
  const priorDifficulty = Math.min(10, Math.max(1, Number(prior?.difficulty ?? 5)));

  // Difficulty drifts up on lapses, down on easy answers (bounded 1..10).
  const dDelta = grade === "again" ? +1.2 : grade === "hard" ? +0.5 : grade === "good" ? -0.1 : -0.6;
  const difficulty = Math.min(10, Math.max(1, priorDifficulty + dDelta));

  // Retention estimate right before this review, from elapsed days since last review.
  const elapsedDays = prior?.last_reviewed_at
    ? Math.max(0, (Date.now() - +new Date(prior.last_reviewed_at as unknown as string)) / DAY_MS)
    : 0;
  const retentionBefore = Math.max(0, Math.min(1, Math.exp(-elapsedDays / priorStability)));

  // Stability grows with successful reviews, shrinks on lapses. Easier cards + lower recent
  // retention → bigger stability gain (spacing effect).
  let stability: number;
  if (grade === "again") {
    stability = Math.max(0.5, priorStability * 0.3);
  } else {
    const gradeMult = grade === "hard" ? 1.05 : grade === "good" ? 1.4 : 1.9;
    const difficultyMult = 1 + (5 - difficulty) * 0.06;                // easier → bigger boost
    const forgetBonus = 1 + Math.max(0, 0.6 - retentionBefore) * 0.8;   // recovering forgotten → boost
    stability = priorStability * gradeMult * difficultyMult * forgetBonus;
  }
  stability = Math.min(365, Math.max(0.5, stability));

  return {
    ease: Number(nextEase.toFixed(3)),
    interval_days: nextInterval,
    repetitions: nextReps,
    next_review_at: nextAt,
    level,
    status: grade,
    correct: grade === "again" ? 0 : 1,
    stability: Number(stability.toFixed(3)),
    difficulty: Number(difficulty.toFixed(2)),
    retention: Number(retentionBefore.toFixed(3)),
  };
}

/** Retention estimate for a card given its state (exponential forgetting curve using stability). */
export function estimateRetention(state: Partial<SrsState> & { last_reviewed_at?: string | null }): number {
  if (!state.last_reviewed_at) return 0;
  const elapsedDays = (Date.now() - +new Date(state.last_reviewed_at)) / DAY_MS;
  const stability = Math.max(0.1, Number(state.stability ?? state.interval_days ?? 1));
  return Math.max(0, Math.min(1, Math.exp(-elapsedDays / stability)));
}

/** True if the card is due for review now. */
export function isDue(nextReviewAt: string | null | undefined): boolean {
  if (!nextReviewAt) return true; // never reviewed
  return +new Date(nextReviewAt) <= Date.now();
}

// ---------------- Smart categories ----------------

export type SmartCategory = "critical" | "high_risk" | "due" | "recent" | "mastered" | "new";

export interface CategorizeInput {
  next_review_at?: string | null;
  last_reviewed_at?: string | null;
  repetitions?: number | null;
  interval_days?: number | null;
  stability?: number | null;
  difficulty?: number | null;
}

/** Assign a single smart category to a card based on its review state. */
export function categorizeCard(review: CategorizeInput | null | undefined): SmartCategory {
  if (!review || !review.last_reviewed_at) return "new";
  const retention = estimateRetention({
    last_reviewed_at: review.last_reviewed_at,
    stability: review.stability ?? undefined,
    interval_days: review.interval_days ?? undefined,
  });
  const reps = Number(review.repetitions ?? 0);
  const interval = Number(review.interval_days ?? 0);
  const wasMastered = reps >= 5 && interval >= 21;

  if (wasMastered && retention < 0.5) return "critical";
  if (retention < 0.7) return "high_risk";
  if (isDue(review.next_review_at)) return "due";
  if (reps >= 5 && interval >= 21) return "mastered";
  return "recent";
}

export const CATEGORY_META: Record<SmartCategory, { label: string; icon: string; tone: string }> = {
  critical:  { label: "Critical revision",   icon: "🔥", tone: "text-destructive bg-destructive/15 border-destructive/30" },
  high_risk: { label: "High risk",           icon: "⚠️", tone: "text-warning bg-warning/15 border-warning/30" },
  due:       { label: "Due today",           icon: "📅", tone: "text-brand bg-brand-soft border-brand/30" },
  recent:    { label: "Recently learned",    icon: "🧠", tone: "text-foreground bg-muted border-border" },
  mastered:  { label: "Mastered",            icon: "⭐", tone: "text-success bg-success/15 border-success/30" },
  new:       { label: "New",                 icon: "✨", tone: "text-muted-foreground bg-muted border-border" },
};

