/**
 * Raman's single-action recommender at the end of every session. Pure.
 */
import type { NextAction, SessionAnswer, SessionGoal } from "./types";
import { rollingAccuracy, confidenceIllusion } from "./adaptive";
import { weakestConcept } from "./mistake-intelligence";

export function chooseNextAction(
  answers: SessionAnswer[],
  goal: SessionGoal,
): NextAction {
  const acc = rollingAccuracy(answers, Math.max(5, answers.length));
  const illusion = confidenceIllusion(answers);
  const weak = weakestConcept(answers);

  if (illusion >= 40) {
    return {
      kind: "review-mistakes",
      label: "Review today's mistakes",
      reason: "Confidence didn't match accuracy — worth a second look.",
      estMinutes: 6,
    };
  }
  if (weak && acc < 65) {
    return {
      kind: "revise-weak",
      label: `Revise ${humanize(weak)}`,
      reason: "One weak spot is dragging the average.",
      estMinutes: 8,
    };
  }
  if (acc >= 85 && goal !== "exam-prep") {
    return {
      kind: "practice-pyq",
      label: "Try exam-level PYQs",
      reason: "You've earned it — let's step up.",
      estMinutes: 12,
    };
  }
  if (goal === "learn") {
    return {
      kind: "generate-flashcards",
      label: "Create flashcards to lock it in",
      reason: "Short spaced reps beat re-reading.",
      estMinutes: 5,
      href: "/ai/smart-flashcards",
    };
  }
  return {
    kind: "continue-chapter",
    label: "Continue this chapter",
    reason: "Momentum matters — one more short stretch.",
    estMinutes: 10,
  };
}

function humanize(k: string) {
  return k.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
