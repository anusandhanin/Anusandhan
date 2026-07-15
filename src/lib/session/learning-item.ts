/**
 * LearningItem — canonical shape every learning surface maps into.
 * Pure. Adapters live in ./adapters/*. Existing question types stay untouched.
 */
import type { Difficulty } from "./types";

export type LearningItemType =
  | "mcq"
  | "multi-select"
  | "true-false"
  | "short-answer"
  | "flashcard"
  | "numeric"
  | "match"
  | "fill-blank";

export interface LearningItem {
  id: string;
  conceptId?: string;
  difficulty: Difficulty;
  questionType: LearningItemType;
  prompt: string;
  choices?: string[];
  correctAnswer?: string | string[];
  explanation?: string;
  relatedConcepts?: string[];
  tags?: string[];
  metadata?: Record<string, unknown>;
}

export function isLearningItem(x: unknown): x is LearningItem {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return typeof o.id === "string" && typeof o.prompt === "string";
}
