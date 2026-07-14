/**
 * Retrieval APIs — canonical read surface for concept-first queries.
 * Used by Home, Classroom, Exam Hub, Planner, Raman, Search, Journeys
 * and Recommendations.
 */

import { conceptRegistry } from "./registry";
import { neighborhood, relationshipsFrom, relationshipsTo } from "./relationships";
import { getState, listUserState } from "./state";
import { contentForConcept } from "./linking";
import { getEvidence } from "./evidence";
import type { Concept, ConceptId } from "./types";

export function getConcept(id: ConceptId): Concept | undefined {
  return conceptRegistry.get(id);
}

export function findConcept(term: string): Concept | undefined {
  return conceptRegistry.findByTitleOrAlias(term);
}

export function relatedConcepts(id: ConceptId, depth = 1): Concept[] {
  return neighborhood(id, depth)
    .map((cid) => conceptRegistry.get(cid))
    .filter((c): c is Concept => Boolean(c));
}

export function conceptCluster(id: ConceptId): Concept[] {
  const seed = conceptRegistry.get(id);
  if (!seed) return [];
  const ids = new Set<ConceptId>([
    id,
    ...seed.relatedConcepts,
    ...seed.dependencies,
    ...seed.prerequisites,
    ...relationshipsFrom(id).map((e) => e.to),
    ...relationshipsTo(id).map((e) => e.from),
  ]);
  return [...ids].map((cid) => conceptRegistry.get(cid)).filter((c): c is Concept => Boolean(c));
}

export function weakConcepts(userId: string, limit = 10): Concept[] {
  return rankUserConcepts(userId, (s) => 1 - s.mastery + (1 - s.retention) * 0.5)
    .slice(0, limit);
}

export function strongConcepts(userId: string, limit = 10): Concept[] {
  return rankUserConcepts(userId, (s) => s.mastery + s.retention).slice(0, limit);
}

export function frequentlyMissedConcepts(userId: string, limit = 10): Concept[] {
  const withMistakes = listUserState(userId)
    .map((s) => ({ s, ev: getEvidence(userId, s.conceptId) }))
    .filter((x) => (x.ev?.mistakes ?? 0) > 0)
    .sort((a, b) => (b.ev!.mistakes) - (a.ev!.mistakes))
    .slice(0, limit);
  return withMistakes
    .map((x) => conceptRegistry.get(x.s.conceptId))
    .filter((c): c is Concept => Boolean(c));
}

export function examConcepts(exam: string, limit = 50): Concept[] {
  return conceptRegistry
    .list()
    .filter((c) => c.examRelevance.some((r) => r.exam === exam))
    .sort((a, b) => weightForExam(b, exam) - weightForExam(a, exam))
    .slice(0, limit);
}

export function conceptTimeline(userId: string, id: ConceptId) {
  const state = getState(userId, id);
  const ev = getEvidence(userId, id);
  const linked = contentForConcept(id);
  return { state, evidence: ev, links: linked };
}

export function knowledgeNeighborhood(id: ConceptId, depth = 2) {
  const centre = conceptRegistry.get(id);
  const concepts = relatedConcepts(id, depth);
  const relations = [...relationshipsFrom(id), ...relationshipsTo(id)];
  return { centre, concepts, relations };
}

function rankUserConcepts(userId: string, score: (s: ReturnType<typeof getState>) => number): Concept[] {
  return listUserState(userId)
    .sort((a, b) => score(b) - score(a))
    .map((s) => conceptRegistry.get(s.conceptId))
    .filter((c): c is Concept => Boolean(c));
}

function weightForExam(c: Concept, exam: string): number {
  return c.examRelevance.find((r) => r.exam === exam)?.weight ?? 0;
}
