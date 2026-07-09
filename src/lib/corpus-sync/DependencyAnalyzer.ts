import type { ChangeEvent, EntityType } from "./types";

export type DependentResource =
  | "concept_graph"
  | "mind_map"
  | "flashcards"
  | "notes"
  | "practice_questions"
  | "mock_tests"
  | "study_plans"
  | "difficulty_map"
  | "topic_weightage"
  | "embeddings"
  | "search_index"
  | "tutor_context"
  | "recommendations"
  | "analytics";

const DEPENDENCY_MAP: Record<EntityType, DependentResource[]> = {
  syllabus: [
    "concept_graph", "mind_map", "flashcards", "notes",
    "practice_questions", "mock_tests", "study_plans",
    "topic_weightage", "embeddings", "search_index",
    "tutor_context", "recommendations", "analytics",
  ],
  chapter: ["mind_map", "notes", "flashcards", "study_plans", "embeddings", "search_index"],
  topic: ["mind_map", "notes", "flashcards", "embeddings", "search_index", "tutor_context"],
  concept: ["concept_graph", "mind_map", "embeddings", "tutor_context"],
  formula: ["flashcards", "notes", "practice_questions", "embeddings"],
  question: ["mock_tests", "practice_questions", "difficulty_map", "embeddings", "search_index"],
  answer_key: ["practice_questions", "mock_tests", "analytics"],
  resource: ["notes", "embeddings", "search_index"],
  document: ["embeddings", "search_index", "tutor_context"],
  notification: ["analytics", "recommendations"],
  metadata: ["search_index", "analytics"],
  kg_node: ["concept_graph", "mind_map", "recommendations"],
  kg_edge: ["concept_graph", "recommendations"],
};

export class DependencyAnalyzer {
  analyze(change: ChangeEvent): DependentResource[] {
    return DEPENDENCY_MAP[change.entityType] ?? [];
  }

  analyzeBatch(changes: ChangeEvent[]): Map<string, DependentResource[]> {
    const out = new Map<string, DependentResource[]>();
    for (const c of changes) out.set(c.id, this.analyze(c));
    return out;
  }
}
