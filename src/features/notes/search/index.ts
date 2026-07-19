/**
 * Search — a facet-aware scorer that will later be paired with a
 * semantic embedding fetch. The signature is stable so the UI can
 * swap the ranker without touching consumers.
 */

import type { Note } from "../types";

export interface SearchQuery {
  text?: string;
  concept?: string;
  formula?: string;
  question?: string;
  definition?: string;
  topic?: string;
  exam?: string;
  subject?: string;
  tag?: string;
  after?: number;
  before?: number;
  difficulty?: "beginner" | "intermediate" | "advanced";
}

export interface SearchResult {
  note: Note;
  score: number;
  matched: string[];
}

export function search(notes: Note[], query: SearchQuery, limit = 20): SearchResult[] {
  const out: SearchResult[] = [];
  const q = (query.text ?? "").toLowerCase();
  for (const note of notes) {
    let score = 0;
    const matched: string[] = [];
    const hay = `${note.meta.title} ${note.blocks.map((b) => b.text ?? "").join(" ")}`.toLowerCase();

    if (q) {
      if (hay.includes(q)) { score += 20; matched.push("text"); }
      if (note.meta.title.toLowerCase().includes(q)) { score += 40; matched.push("title"); }
    }
    if (query.subject && note.meta.subject?.toLowerCase() === query.subject.toLowerCase()) { score += 15; matched.push("subject"); }
    if (query.exam && note.meta.exam?.toLowerCase() === query.exam.toLowerCase()) { score += 10; matched.push("exam"); }
    if (query.tag && note.meta.tags.includes(query.tag)) { score += 8; matched.push("tag"); }
    if (query.after && note.meta.updatedAt >= query.after) score += 2;
    if (query.before && note.meta.updatedAt <= query.before) score += 2;
    if (query.formula && hay.includes(query.formula.toLowerCase())) { score += 12; matched.push("formula"); }
    if (query.definition && hay.includes(query.definition.toLowerCase())) { score += 10; matched.push("definition"); }
    if (query.concept && hay.includes(query.concept.toLowerCase())) { score += 10; matched.push("concept"); }
    if (query.topic && hay.includes(query.topic.toLowerCase())) { score += 6; matched.push("topic"); }
    if (query.question && hay.includes(query.question.toLowerCase())) { score += 6; matched.push("question"); }

    if (score > 0) out.push({ note, score, matched });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}
