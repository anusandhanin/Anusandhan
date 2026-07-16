/**
 * RC5 — Weekly Learning Review.
 *
 * Deterministic composer that turns a week of signals into a short
 * mentor-style review with concrete next steps. Not a stats dump.
 */

import type { LearningHealthBreakdown } from "./types";

export type WeeklyReviewSignals = {
  weekOf: string;                               // ISO date (Mon)
  totalStudyMinutes: number;
  strongestSubjects: string[];
  weakestSubjects: string[];
  completedGoals: string[];
  missedGoals: string[];
  mockDelta?: number;
  learningHealth?: LearningHealthBreakdown;
  suggestedRevisions?: string[];
};

export type WeeklyReview = {
  weekOf: string;
  headline: string;
  paragraphs: string[];
  nextWeekGoals: string[];
};

function humanMinutes(m: number): string {
  const h = Math.floor(m / 60), mm = m % 60;
  if (!h) return `${mm} min`;
  if (!mm) return `${h}h`;
  return `${h}h ${mm}m`;
}

export function composeWeeklyReview(s: WeeklyReviewSignals): WeeklyReview {
  const paragraphs: string[] = [];
  paragraphs.push(
    `You studied for ${humanMinutes(s.totalStudyMinutes)} this week.` +
    (s.strongestSubjects.length ? ` Your strongest area was ${s.strongestSubjects[0]}.` : ""),
  );

  if (s.weakestSubjects.length) {
    paragraphs.push(`The topic that needs the most attention next week is ${s.weakestSubjects[0]}. Two focused sessions should be enough to close the gap.`);
  }

  if (s.completedGoals.length) {
    paragraphs.push(`You completed ${s.completedGoals.length} of your planner goals — ${s.completedGoals.slice(0, 3).join(", ")}${s.completedGoals.length > 3 ? "…" : ""}.`);
  }
  if (s.missedGoals.length) {
    paragraphs.push(`A few goals slipped: ${s.missedGoals.slice(0, 3).join(", ")}. Pull one of them into Monday so the streak continues.`);
  }

  if (typeof s.mockDelta === "number") {
    const dir = s.mockDelta >= 0 ? "improved" : "dipped";
    paragraphs.push(`Mock performance ${dir} by ${Math.abs(Math.round(s.mockDelta * 100))}% versus the previous attempt.`);
  }

  if (s.learningHealth) {
    const weakest = [...s.learningHealth.components].sort((a, b) => a.score - b.score)[0];
    if (weakest) paragraphs.push(`Learning Health sits at ${s.learningHealth.overall}/100. ${weakest.label} is the lever with the biggest upside — ${weakest.improve}`);
  }

  const nextWeekGoals: string[] = [];
  if (s.weakestSubjects[0]) nextWeekGoals.push(`Two 45-minute sessions on ${s.weakestSubjects[0]}.`);
  (s.suggestedRevisions ?? []).slice(0, 2).forEach((r) => nextWeekGoals.push(`Clear revision: ${r}.`));
  nextWeekGoals.push("One full-length or sectional mock on Sunday.");

  return {
    weekOf: s.weekOf,
    headline: s.mockDelta && s.mockDelta > 0
      ? "Momentum is on your side — keep it small and steady."
      : "A calm reset week — small, consistent moves.",
    paragraphs,
    nextWeekGoals,
  };
}
