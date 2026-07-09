import type { KnowledgeGraph } from "../graph/knowledge-graph";
import type { KGEntity } from "../types";

export interface GeneratedFlashcard {
  front: string;
  back: string;
  difficulty: "easy" | "medium" | "hard" | "expert";
  topicId?: string;
  chapterId?: string;
  subjectId?: string;
  examId?: string;
  tags: string[];
  revisionIntervalDays: number;
  confidence: number;
  sourceEntityId: string;
}

const intervalFor = (difficulty: string) =>
  difficulty === "easy" ? 7 : difficulty === "medium" ? 4 : difficulty === "hard" ? 2 : 1;

/** Derive flashcards from Concept/Definition/Formula nodes already in the graph. */
export function generateFlashcards(graph: KnowledgeGraph): GeneratedFlashcard[] {
  const out: GeneratedFlashcard[] = [];
  for (const e of graph.allEntities()) {
    const card = toFlashcard(e);
    if (card) out.push(card);
  }
  return out;
}

function toFlashcard(e: KGEntity): GeneratedFlashcard | null {
  const diff = (e.metadata.difficulty ?? "medium") as GeneratedFlashcard["difficulty"];
  const base = {
    difficulty: diff,
    topicId: e.metadata.topic,
    chapterId: e.metadata.chapter,
    subjectId: e.metadata.subject,
    examId: e.metadata.exam,
    tags: e.metadata.tags ?? [],
    revisionIntervalDays: intervalFor(diff),
    confidence: e.confidenceScore,
    sourceEntityId: e.id,
  };
  switch (e.type) {
    case "Definition":
      return { ...base, front: `Define: ${e.title}`, back: e.description ?? e.summary ?? "" };
    case "Concept":
      return { ...base, front: `Explain: ${e.title}`, back: e.summary ?? e.description ?? "" };
    case "Formula":
      return { ...base, front: `Formula for: ${e.description ?? e.title}`, back: e.title };
    case "Theorem":
      return { ...base, front: `State the theorem: ${e.title}`, back: e.description ?? "" };
    default:
      return null;
  }
}
