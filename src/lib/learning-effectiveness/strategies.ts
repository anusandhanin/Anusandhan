/**
 * Strategy Registry — reusable, measurable learning strategies (ordered
 * capability sequences). Strategies are lightweight templates that any
 * surface can log against; ALJE journeys are the primary consumer.
 */

import {
  getStrategyRuns,
  listObservations,
  listStrategies,
  markStrategyCompletion,
  markStrategyRun,
  registerStrategy,
} from "./store";
import { scoreFromObservations } from "./scoring";
import type { StrategyDefinition, StrategyEffectiveness } from "./types";

export function defineStrategy(def: StrategyDefinition): void { registerStrategy(def); }

// Seed a small set of common strategies. Additive — surfaces may add more.
defineStrategy({
  id: "strat.flashcards-then-quiz",
  title: "Flashcards → Quiz",
  description: "Encode with flashcards, verify with a short quiz.",
  steps: [{ capability: "flashcards", intent: "memorize" }, { capability: "quiz", intent: "practice" }],
  expected: [
    { metric: "retention", direction: "increase", targetDelta: 0.05, minSample: 3 },
    { metric: "accuracy", direction: "increase", targetDelta: 0.05, minSample: 3 },
  ],
  tags: ["revision"],
});
defineStrategy({
  id: "strat.reader-notes-quiz",
  title: "Reader → Notes → Quiz",
  description: "Read the material, structure notes, then verify.",
  steps: [
    { capability: "reader", intent: "learn" },
    { capability: "notes", intent: "understand" },
    { capability: "quiz", intent: "practice" },
  ],
  expected: [
    { metric: "mastery", direction: "increase", targetDelta: 0.05, minSample: 3 },
    { metric: "confidence", direction: "increase", targetDelta: 0.05, minSample: 3 },
  ],
  tags: ["mastery"],
});
defineStrategy({
  id: "strat.recovery-mock-then-raman",
  title: "Recovery Mock → Raman Review",
  description: "Retry the same terrain, then debrief with Raman.",
  steps: [
    { capability: "mock-tests", intent: "recovery" },
    { capability: "raman-tutor", intent: "mentor" },
  ],
  expected: [
    { metric: "reattempt_performance", direction: "increase", targetDelta: 0.08, minSample: 2 },
  ],
  tags: ["recovery"],
});
defineStrategy({
  id: "strat.concept-review-then-mock",
  title: "Concept Review → Mock",
  description: "Revise a weak concept, then test under pressure.",
  steps: [
    { capability: "revision", intent: "revise" },
    { capability: "mock-tests", intent: "assessment" },
  ],
  expected: [{ metric: "retention", direction: "increase", targetDelta: 0.05, minSample: 3 }],
  tags: ["revision", "assessment"],
});
defineStrategy({
  id: "strat.exam-sprint",
  title: "Exam Sprint",
  description: "PYQs, mock, mistake review — condensed.",
  steps: [
    { capability: "pyqs", intent: "practice" },
    { capability: "mock-tests", intent: "exam-readiness" },
    { capability: "mistake-book", intent: "review" },
  ],
  expected: [{ metric: "accuracy", direction: "increase", targetDelta: 0.05, minSample: 2 }],
  tags: ["sprint"],
});

export function recordStrategyRun(userId: string, strategyId: string): void {
  markStrategyRun(userId, strategyId);
}
export function recordStrategyCompletion(userId: string, strategyId: string): void {
  markStrategyCompletion(userId, strategyId);
}

export function strategyEffectiveness(
  userId: string, strategyId: string,
): StrategyEffectiveness | null {
  const runs = getStrategyRuns(userId, strategyId);
  if (runs.runs === 0) return null;
  const obs = listObservations(userId, { strategyId });
  const score = scoreFromObservations(obs);
  return {
    strategyId,
    runs: runs.runs,
    completions: runs.completions,
    completionRate: runs.runs ? runs.completions / runs.runs : 0,
    averageGain: score.components,
    score,
  };
}

export function bestStrategyFor(
  userId: string, tag?: string,
): StrategyEffectiveness | null {
  const defs = listStrategies().filter((s) => (tag ? s.tags?.includes(tag) : true));
  const scored = defs
    .map((d) => strategyEffectiveness(userId, d.id))
    .filter((v): v is StrategyEffectiveness => Boolean(v));
  if (!scored.length) return null;
  // Require enough evidence before preferring a personal strategy over defaults.
  const supported = scored.filter((s) => s.score.confidence >= 0.3 && s.runs >= 3);
  const pool = supported.length ? supported : scored;
  return pool.sort((a, b) => b.score.overall - a.score.overall)[0];
}

export function allStrategyEffectiveness(userId: string): StrategyEffectiveness[] {
  return listStrategies()
    .map((s) => strategyEffectiveness(userId, s.id))
    .filter((v): v is StrategyEffectiveness => Boolean(v));
}
