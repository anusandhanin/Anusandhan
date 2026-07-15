/**
 * Adapters — map platform-specific question shapes into the canonical
 * LearningItem. Pure; never touch the source records.
 */
import type { LearningItem, LearningItemType } from "../learning-item";
import type { Difficulty } from "../types";

function normDifficulty(d: unknown): Difficulty {
  const s = String(d ?? "medium").toLowerCase();
  if (s === "easy" || s === "hard" || s === "pyq") return s;
  return "medium";
}

function normType(t: unknown, hasChoices: boolean): LearningItemType {
  const s = String(t ?? "").toLowerCase();
  if (s.includes("flash")) return "flashcard";
  if (s.includes("multi")) return "multi-select";
  if (s.includes("bool") || s.includes("true")) return "true-false";
  if (s.includes("num")) return "numeric";
  if (s.includes("match")) return "match";
  if (s.includes("blank") || s.includes("fill")) return "fill-blank";
  if (s.includes("short") || s.includes("free")) return "short-answer";
  return hasChoices ? "mcq" : "short-answer";
}

export function fromQuizQuestion(q: Record<string, unknown>): LearningItem {
  const choices = (q.choices ?? q.options) as string[] | undefined;
  return {
    id: String(q.id ?? crypto.randomUUID()),
    conceptId: (q.conceptId ?? q.concept_id) as string | undefined,
    difficulty: normDifficulty(q.difficulty),
    questionType: normType(q.type ?? q.question_type, Array.isArray(choices)),
    prompt: String(q.prompt ?? q.question ?? ""),
    choices,
    correctAnswer: (q.correctAnswer ?? q.correct_answer ?? q.answer) as string | string[] | undefined,
    explanation: (q.explanation ?? q.solution) as string | undefined,
    relatedConcepts: (q.relatedConcepts ?? q.related_concepts) as string[] | undefined,
    tags: q.tags as string[] | undefined,
    metadata: { source: "quiz", ...(q.metadata as Record<string, unknown> | undefined) },
  };
}

export function fromPyqQuestion(q: Record<string, unknown>): LearningItem {
  const base = fromQuizQuestion(q);
  return { ...base, difficulty: "pyq", metadata: { ...(base.metadata ?? {}), source: "pyq", year: q.year, exam: q.exam } };
}

export function fromFlashcard(c: Record<string, unknown>): LearningItem {
  return {
    id: String(c.id ?? crypto.randomUUID()),
    conceptId: (c.conceptId ?? c.concept_id) as string | undefined,
    difficulty: normDifficulty(c.difficulty),
    questionType: "flashcard",
    prompt: String(c.front ?? c.question ?? c.prompt ?? ""),
    correctAnswer: String(c.back ?? c.answer ?? ""),
    explanation: (c.explanation ?? c.notes) as string | undefined,
    tags: c.tags as string[] | undefined,
    metadata: { source: "flashcard" },
  };
}

export function fromGeneratedQuestion(q: Record<string, unknown>): LearningItem {
  return { ...fromQuizQuestion(q), metadata: { ...(q.metadata as Record<string, unknown> | undefined), source: "generated" } };
}

export function fromMockQuestion(q: Record<string, unknown>): LearningItem {
  return { ...fromQuizQuestion(q), metadata: { ...(q.metadata as Record<string, unknown> | undefined), source: "mock" } };
}
