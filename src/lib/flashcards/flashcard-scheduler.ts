/**
 * Flashcards — SM-2 scheduler.
 *
 * Pure functions computing the next review state from a confidence rating.
 * The store persists the returned state; this module NEVER writes.
 *
 *  Rating grade → SM-2 quality
 *    "again" → 1   ("blackout" family, resets repetition)
 *    "hard"  → 3
 *    "good"  → 4
 *    "easy"  → 5
 */

import type { ReviewState } from "./flashcard-store";

export type Confidence = "again" | "hard" | "good" | "easy";

const MASTERED_INTERVAL_DAYS = 60;

function grade(c: Confidence): number {
  switch (c) {
    case "again": return 1;
    case "hard":  return 3;
    case "good":  return 4;
    case "easy":  return 5;
  }
}

function clampEase(e: number): number {
  return Math.max(1.3, Math.min(3.0, Number(e.toFixed(3))));
}

export type ScheduleResult = {
  next: ReviewState;
  interval_days: number;
  became_mastered: boolean;
  lapsed: boolean;
};

export function scheduleNext(prev: ReviewState, confidence: Confidence, now = new Date()): ScheduleResult {
  const q = grade(confidence);
  const lapsed = q < 3;

  let ease = prev.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  ease = clampEase(ease);

  let repetition = prev.repetition;
  let interval_days: number;

  if (lapsed) {
    repetition = 0;
    interval_days = 1;
  } else {
    repetition = prev.repetition + 1;
    if (repetition === 1) interval_days = 1;
    else if (repetition === 2) interval_days = 6;
    else interval_days = Math.round(prev.interval_days * ease);
  }

  const due = new Date(now.getTime() + interval_days * 86_400_000);
  const streak = lapsed ? 0 : prev.streak + 1;
  const lapses = lapsed ? prev.lapses + 1 : prev.lapses;
  const became_mastered = !prev.mastered && !lapsed
    && interval_days >= MASTERED_INTERVAL_DAYS && repetition >= 5;

  const next: ReviewState = {
    ease,
    interval_days,
    repetition,
    last_reviewed_at: now.toISOString(),
    due_at: due.toISOString(),
    lapses,
    streak,
    mastered: prev.mastered || became_mastered,
  };
  return { next, interval_days, became_mastered, lapsed };
}

export function isDue(state: ReviewState, now = Date.now()): boolean {
  const t = Date.parse(state.due_at);
  return !state.mastered && (!t || t <= now);
}
