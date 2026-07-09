/**
 * Practice Scoring.
 *
 * Deterministic evaluation of a student's response against a
 * PracticeQuestion. Never calls an LLM. Downstream Evaluation Pipeline
 * may enrich subjective answers with rubric-based scoring; this module
 * provides the fast objective path.
 */

import type { DifficultyLevel, PracticeQuestion } from "./practice-generator";

export type AnswerValue = string | string[] | number | boolean | null;

export type EvaluationResult = {
  correct: boolean;
  partial: number;                 // 0..1
  accuracy: number;                // 0..1
  confidence: number;              // 0..1 (self-reported or inferred)
  time_taken_ms: number;
  difficulty: DifficultyLevel;
  mastery_gain: number;            // -1..1
  learning_velocity: number;       // questions/min effective
  hints_used: number;
  solution_viewed: boolean;
  feedback: string;
};

const DIFFICULTY_WEIGHT: Record<DifficultyLevel, number> = {
  easy: 0.6, medium: 1, hard: 1.4, expert: 1.8,
};

function eqAny(a: AnswerValue, b: AnswerValue): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    const A = new Set(a.map(String));
    const B = new Set(b.map(String));
    if (A.size !== B.size) return false;
    for (const v of A) if (!B.has(v)) return false;
    return true;
  }
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) < 1e-6;
  return String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();
}

function partialCredit(
  submitted: AnswerValue, expected: AnswerValue,
): number {
  if (Array.isArray(submitted) && Array.isArray(expected)) {
    const S = new Set(submitted.map(String));
    const E = new Set(expected.map(String));
    let hit = 0;
    for (const v of S) if (E.has(v)) hit++;
    let miss = 0;
    for (const v of E) if (!S.has(v)) miss++;
    const total = E.size + miss;
    return total ? Math.max(0, (hit - miss * 0.5)) / E.size : 0;
  }
  return eqAny(submitted, expected) ? 1 : 0;
}

export function evaluateAnswer(input: {
  question: PracticeQuestion;
  submitted: AnswerValue;
  time_taken_ms: number;
  hints_used?: number;
  solution_viewed?: boolean;
  self_confidence?: number;
}): EvaluationResult {
  const q = input.question;
  const hints_used = input.hints_used ?? 0;
  const solution_viewed = input.solution_viewed ?? false;
  const expected = (q.answer ?? null) as AnswerValue;
  const partial = q.answer == null ? 0 : partialCredit(input.submitted, expected);
  const correct = partial >= 0.999;
  const accuracy = partial;
  const w = DIFFICULTY_WEIGHT[q.difficulty];
  const penalty = 1 - Math.min(0.6, hints_used * 0.15 + (solution_viewed ? 0.2 : 0));
  const mastery_gain = (correct ? 1 : accuracy - 0.5) * w * penalty;
  const seconds = Math.max(1, input.time_taken_ms / 1000);
  const learning_velocity = (accuracy * 60) / seconds;
  const confidence = input.self_confidence ?? (correct ? 0.9 : accuracy);
  return {
    correct,
    partial,
    accuracy,
    confidence,
    time_taken_ms: input.time_taken_ms,
    difficulty: q.difficulty,
    mastery_gain,
    learning_velocity,
    hints_used,
    solution_viewed,
    feedback: correct
      ? "Correct — well reasoned."
      : accuracy > 0
        ? "Partially correct — review the solution steps."
        : "Not quite — review the hints and solution.",
  };
}
