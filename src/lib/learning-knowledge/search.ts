/**
 * Concept-first search. Returns the matched concept plus every piece of
 * connected content (notes, flashcards, quizzes, mocks, PYQs, reader,
 * planner sessions, Raman conversations, journeys) through the concept
 * link registry.
 */

import { conceptRegistry } from "./registry";
import { contentForConcept } from "./linking";
import type { Concept, ConceptLink } from "./types";
import { slugify } from "./util";

export interface ConceptSearchHit {
  concept: Concept;
  score: number;
  content: {
    notes: ConceptLink[];
    flashcards: ConceptLink[];
    quizzes: ConceptLink[];
    mocks: ConceptLink[];
    pyqs: ConceptLink[];
    reader: ConceptLink[];
    planner: ConceptLink[];
    raman: ConceptLink[];
    journeys: ConceptLink[];
    other: ConceptLink[];
  };
}

export function searchConcepts(query: string, limit = 10): ConceptSearchHit[] {
  const q = slugify(query);
  if (!q) return [];
  const scored = conceptRegistry.list().map((c) => ({ concept: c, score: scoreConcept(c, q) }));
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ concept, score }) => ({ concept, score, content: bucketize(contentForConcept(concept.id)) }));
}

function scoreConcept(c: Concept, q: string): number {
  const bag = [c.title, ...c.aliases, ...c.keywords].map(slugify);
  let score = 0;
  for (const term of bag) {
    if (term === q) score += 1;
    else if (term.includes(q) || q.includes(term)) score += 0.5;
  }
  return score;
}

function bucketize(links: ConceptLink[]): ConceptSearchHit["content"] {
  const out: ConceptSearchHit["content"] = {
    notes: [], flashcards: [], quizzes: [], mocks: [], pyqs: [],
    reader: [], planner: [], raman: [], journeys: [], other: [],
  };
  for (const l of links) {
    switch (l.contentType) {
      case "note": out.notes.push(l); break;
      case "flashcard": out.flashcards.push(l); break;
      case "quiz":
      case "quiz_question": out.quizzes.push(l); break;
      case "mock":
      case "mock_question": out.mocks.push(l); break;
      case "pyq": out.pyqs.push(l); break;
      case "reader": out.reader.push(l); break;
      case "planner": out.planner.push(l); break;
      case "raman": out.raman.push(l); break;
      case "journey": out.journeys.push(l); break;
      default: out.other.push(l);
    }
  }
  return out;
}
