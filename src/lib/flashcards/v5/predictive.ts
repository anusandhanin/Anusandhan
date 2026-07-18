/**
 * Flashcards V5 — predictive assistance.
 *
 * Turn a card's private history into at most ONE short, genuine
 * observation. These hints should feel helpful, never chatty. The
 * consumer surface must show them sparingly (one per card, dismissable,
 * hidden behind the progressive reveal for `ramanActions`).
 *
 * Pure — no React, no I/O.
 */

import type { Flashcard, Confidence } from "@/lib/flashcards";

export type HintKind =
  | "repeated_forgetting"
  | "co_occurring_concept"
  | "exam_recency"
  | "recovered"
  | "long_retention";

export interface PredictiveHint {
  kind: HintKind;
  /** Short human sentence — no emoji, no exclamation. */
  message: string;
}

export interface CardHistory {
  /** Ratings ordered oldest → newest. */
  ratings: Confidence[];
  /** ISO date of the most recent successful ("good" or "easy") rating, or null. */
  lastMasteredAt: string | null;
  /** Concept ids that frequently appear alongside this card's concept. */
  coOccurringConcepts?: string[];
  /** Exam codes where this concept has appeared in the last 2 years. */
  recentExamCodes?: string[];
}

const DAY_MS = 86_400_000;

/**
 * Choose the single most relevant hint. Priority order matches how a
 * mentor would notice things: struggles first, then wins, then context.
 */
export function derivePredictiveHint(
  _card: Flashcard,
  history: CardHistory,
  now: number = Date.now(),
): PredictiveHint | null {
  const recent = history.ratings.slice(-3);

  // 1. Repeated forgetting — three sessions in a row marked "again".
  if (recent.length === 3 && recent.every((r) => r === "again")) {
    return {
      kind: "repeated_forgetting",
      message: "You've forgotten this three sessions in a row. Slow down on the answer.",
    };
  }

  // 2. Recovered — most recent is good/easy after a prior "again".
  const last = history.ratings.at(-1);
  const prior = history.ratings.at(-2);
  if ((last === "good" || last === "easy") && prior === "again") {
    return { kind: "recovered", message: "Good recovery." };
  }

  // 3. Long retention — mastered more than 30 days ago and still solid.
  if (history.lastMasteredAt) {
    const days = (now - new Date(history.lastMasteredAt).getTime()) / DAY_MS;
    if (days > 30 && (last === "good" || last === "easy")) {
      return {
        kind: "long_retention",
        message: `You mastered this ${Math.round(days)} days ago — great retention.`,
      };
    }
  }

  // 4. Exam recency — this concept has appeared in recent papers.
  if (history.recentExamCodes && history.recentExamCodes.length > 0) {
    const code = history.recentExamCodes[0];
    return {
      kind: "exam_recency",
      message: `This is commonly asked in ${code}.`,
    };
  }

  // 5. Co-occurrence — often appears with another concept.
  if (history.coOccurringConcepts && history.coOccurringConcepts.length > 0) {
    const other = history.coOccurringConcepts[0];
    return {
      kind: "co_occurring_concept",
      message: `This concept often appears with ${other}.`,
    };
  }

  return null;
}
