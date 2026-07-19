/**
 * Embedded micro-quizzes.
 *
 * Each infographic section can emit contextual questions. The bank is
 * deterministic (kind + node id + question index) so mastery updates
 * remain stable across regenerations.
 */

import type { InteractiveNode } from "../types";

export type MicroQuizKind =
  | "mcq"
  | "true-false"
  | "match"
  | "fill-blank"
  | "diagram-label"
  | "sequence"
  | "drag-classify"
  | "case";

export interface MicroQuizQuestion {
  id: string;
  nodeId: string;
  kind: MicroQuizKind;
  prompt: string;
  options?: string[];
  answer: string | string[];
  explanation?: string;
  difficulty?: "easy" | "medium" | "hard";
  conceptIds?: string[];
}

export interface MicroQuizResult {
  questionId: string;
  correct: boolean;
  responseMs: number;
  at: string;
}

export interface MicroQuizScore {
  nodeId: string;
  correct: number;
  total: number;
  accuracy: number;
}

export function scoreByNode(results: MicroQuizResult[], questions: MicroQuizQuestion[]): MicroQuizScore[] {
  const byNode = new Map<string, { correct: number; total: number }>();
  const qById = new Map(questions.map((q) => [q.id, q]));
  for (const r of results) {
    const q = qById.get(r.questionId);
    if (!q) continue;
    const acc = byNode.get(q.nodeId) ?? { correct: 0, total: 0 };
    acc.total += 1;
    if (r.correct) acc.correct += 1;
    byNode.set(q.nodeId, acc);
  }
  return [...byNode.entries()].map(([nodeId, v]) => ({
    nodeId,
    correct: v.correct,
    total: v.total,
    accuracy: v.total ? v.correct / v.total : 0,
  }));
}

/** Deterministic starter bank — real questions come from an AI generator. */
export function seedQuestionsFor(node: InteractiveNode): MicroQuizQuestion[] {
  if (!node.detail) return [];
  return [
    {
      id: `${node.id}::mcq-1`,
      nodeId: node.id,
      kind: "mcq",
      prompt: `Which best describes "${node.label}"?`,
      options: [
        node.detail.slice(0, 80),
        `${node.label} is unrelated.`,
        `${node.label} is a synonym for a different concept.`,
        `None of the above.`,
      ],
      answer: node.detail.slice(0, 80),
      difficulty: "easy",
      conceptIds: node.conceptIds,
    },
  ];
}
