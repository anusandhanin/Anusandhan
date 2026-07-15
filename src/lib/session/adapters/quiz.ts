/**
 * Quiz → LearningItem adapter.
 *
 * Maps existing QuizQuestion records into the canonical LearningItem
 * contract consumed by SessionShell / LearningLauncher. Pure. Adds no
 * new models and duplicates no data.
 */
import type { LearningItem, LearningItemType } from "@/lib/session/learning-item";
import type { Difficulty as SessionDifficulty } from "@/lib/session/types";
import type { QuizPayload, QuizQuestion, Difficulty as QuizDifficulty } from "@/lib/quiz-types";

const KIND_TO_TYPE: Record<QuizQuestion["kind"], LearningItemType> = {
  mcq: "mcq",
  tf: "true-false",
  fib: "fill-blank",
  short: "short-answer",
  ar: "mcq",
  match: "match",
  numerical: "numeric",
  case: "short-answer",
};

function toSessionDifficulty(d: QuizDifficulty): SessionDifficulty {
  if (d === "easy") return "easy";
  if (d === "hard" || d === "expert") return "hard";
  return "medium";
}

function normalizeAnswer(q: QuizQuestion): string | string[] | undefined {
  const a = q.answer;
  if (a == null) return undefined;
  if (Array.isArray(a)) return a.map(String);
  if (typeof a === "number" && q.options) {
    return q.options[a] ?? String(a);
  }
  return String(a);
}

export function quizQuestionToLearningItem(q: QuizQuestion): LearningItem {
  return {
    id: q.id,
    conceptId: q.tags?.[0],
    difficulty: toSessionDifficulty(q.difficulty),
    questionType: KIND_TO_TYPE[q.kind] ?? "short-answer",
    prompt: q.passage ? `${q.passage}\n\n${q.prompt}` : q.prompt,
    choices: q.options,
    correctAnswer: normalizeAnswer(q),
    explanation: q.explanation,
    relatedConcepts: q.tags,
    tags: q.tags,
    metadata: {
      source: "quiz",
      kind: q.kind,
      hint: q.hint,
      pairs: q.pairs,
      ar: q.ar,
      tolerance: q.tolerance,
      subQuestions: q.sub_questions,
      sourceRef: q.source_ref,
    },
  };
}

export function quizToLearningItems(payload: QuizPayload): LearningItem[] {
  return payload.questions.map(quizQuestionToLearningItem);
}
