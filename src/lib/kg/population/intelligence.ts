import type { KnowledgeGraph } from "../graph/knowledge-graph";
import type { KGEntity } from "../types";

export interface TopicIntelligence {
  topicId: string;
  title: string;
  importance: number;         // 0..1 — degree centrality proxy
  examFrequency: number;      // count of PYQs linked
  questionFrequency: number;  // count of any question type
  difficultyTrend: number;    // avg difficulty score
  revisionPriority: number;   // importance × (1 - confidence)
  expectedStudyMinutes: number;
  recommendedRevisionIntervalDays: number;
  knowledgeCompleteness: number; // presence of definition + formula + example
  aiConfidence: number;
}

const difficultyScore: Record<string, number> = { easy: 0.25, medium: 0.5, hard: 0.75, expert: 1 };

export function computeIntelligence(graph: KnowledgeGraph): TopicIntelligence[] {
  const topics = graph.allEntities().filter((e) => ["Topic", "Chapter", "Concept"].includes(e.type));
  const relCounts = degreeMap(graph);
  const maxDegree = Math.max(1, ...relCounts.values());
  return topics.map((t) => summarize(graph, t, relCounts.get(t.id) ?? 0, maxDegree));
}

function summarize(graph: KnowledgeGraph, t: KGEntity, degree: number, maxDegree: number): TopicIntelligence {
  const neigh = graph.neighbors(t.id, 2);
  const pyq = neigh.filter((n) => n.type === "PreviousYearQuestion").length;
  const anyQ = neigh.filter((n) => n.type === "PreviousYearQuestion" || n.type === "PracticeQuestion" || n.type === "MockQuestion").length;
  const diffs = neigh.map((n) => difficultyScore[n.metadata.difficulty ?? "medium"] ?? 0.5);
  const avgDiff = diffs.length ? diffs.reduce((a, b) => a + b, 0) / diffs.length : 0.5;
  const importance = degree / maxDegree;
  const completeness =
    (neigh.some((n) => n.type === "Definition") ? 0.34 : 0) +
    (neigh.some((n) => n.type === "Formula" || n.type === "Theorem") ? 0.33 : 0) +
    (neigh.some((n) => n.type === "Example" || n.type === "WorkedExample") ? 0.33 : 0);
  return {
    topicId: t.id,
    title: t.title,
    importance,
    examFrequency: pyq,
    questionFrequency: anyQ,
    difficultyTrend: avgDiff,
    revisionPriority: importance * (1 - t.confidenceScore),
    expectedStudyMinutes: Math.max(10, Math.round(15 + 30 * avgDiff + 5 * neigh.length)),
    recommendedRevisionIntervalDays: Math.max(1, Math.round(7 * (1 - avgDiff))),
    knowledgeCompleteness: completeness,
    aiConfidence: t.confidenceScore,
  };
}

function degreeMap(graph: KnowledgeGraph) {
  const m = new Map<string, number>();
  for (const r of graph.allRelations()) {
    m.set(r.fromId, (m.get(r.fromId) ?? 0) + 1);
    m.set(r.toId, (m.get(r.toId) ?? 0) + 1);
  }
  return m;
}
