import type { QueryIntent, RetrievalContextSlice, UserContext, ExamContext, MemoryContext, KnowledgeContext } from "./context.types";
import type { RetrievalResult } from "@/lib/retrieval/types";

export function classifyIntent(query: string): QueryIntent {
  const q = query.toLowerCase();
  if (/\b(formula|equation|derive)\b/.test(q)) return "formula";
  if (/\b(calculate|compute|solve|numerical)\b/.test(q)) return "numerical";
  if (/\b(revise|revision|summary)\b/.test(q)) return "revision";
  if (/\b(pyq|previous year|past paper)\b/.test(q)) return "pyq";
  if (/\b(doubt|clarify|confused)\b/.test(q)) return "doubt";
  if (/\b(what is|define|explain|concept)\b/.test(q)) return "concept";
  return "general";
}

export interface PriorityWeights {
  weakTopicBoost: number;
  highWeightBoost: number;
  recentMistakeBoost: number;
  freshnessBoost: number;
}

export const defaultWeights: PriorityWeights = {
  weakTopicBoost: 0.25,
  highWeightBoost: 0.20,
  recentMistakeBoost: 0.15,
  freshnessBoost: 0.05,
};

export function prioritizeResults(
  results: RetrievalResult[],
  user: UserContext,
  exam: ExamContext,
  memory: MemoryContext,
  weights: PriorityWeights = defaultWeights,
): RetrievalResult[] {
  const weak = new Set(user.weakTopics.map((t) => t.toLowerCase()));
  const high = new Set(exam.highWeightageTopics.map((t) => t.toLowerCase()));
  const mistakes = new Set(memory.mistakes.map((m) => m.toLowerCase()));

  return [...results]
    .map((r) => {
      const topic = (r.entity.metadata.topic ?? r.entity.title).toLowerCase();
      let boost = 0;
      const notes: string[] = [];
      if (weak.has(topic)) { boost += weights.weakTopicBoost; notes.push("weak-topic"); }
      if (high.has(topic)) { boost += weights.highWeightBoost; notes.push("high-weight"); }
      if ([...mistakes].some((m) => topic.includes(m))) { boost += weights.recentMistakeBoost; notes.push("mistake"); }
      return { ...r, score: r.score + boost, reasons: [...r.reasons, ...notes] };
    })
    .sort((a, b) => b.score - a.score);
}

export function splitRetrievalByKind(results: RetrievalResult[], citations = [] as RetrievalContextSlice["citations"]): RetrievalContextSlice {
  const docs: RetrievalResult[] = [];
  const pyqs: RetrievalResult[] = [];
  const notes: RetrievalResult[] = [];
  const flashcards: RetrievalResult[] = [];
  for (const r of results) {
    switch (r.entity.type) {
      case "PreviousYearQuestion": pyqs.push(r); break;
      case "Flashcard": flashcards.push(r); break;
      case "Document":
      case "Explanation":
      case "Example":
      case "WorkedExample": notes.push(r); break;
      default: docs.push(r);
    }
  }
  const score = results.length
    ? results.slice(0, 5).reduce((a, r) => a + r.score, 0) / Math.min(5, results.length)
    : 0;
  return { documents: docs, pyqs, notes, flashcards, score, citations };
}

export function knowledgeFromResults(results: RetrievalResult[]): KnowledgeContext {
  const concepts: KnowledgeContext["concepts"] = [];
  const formulas: KnowledgeContext["formulas"] = [];
  const definitions: KnowledgeContext["definitions"] = [];
  for (const r of results) {
    const e = r.entity;
    if (e.type === "Concept" || e.type === "Topic" || e.type === "Subtopic") {
      concepts.push({ id: e.id, name: e.title, summary: e.summary });
    } else if (e.type === "Formula") {
      formulas.push({ id: e.id, latex: e.title, description: e.description });
    } else if (e.type === "Definition") {
      definitions.push({ id: e.id, term: e.title, definition: e.description ?? "" });
    }
  }
  return { concepts, formulas, definitions, relationships: [] };
}
