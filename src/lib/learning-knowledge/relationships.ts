/**
 * Concept relationships — queryable typed edges between concepts.
 *
 * Stored separately from the concept record itself so relationships can
 * be sourced from multiple adapters (KG, concept_memory, PYQ clusters,
 * co-occurrence in mock tests) without mutating the canonical concept.
 */

import type { ConceptId, ConceptRelationship, ConceptRelationType } from "./types";

const edges: ConceptRelationship[] = [];

export function connectConcepts(rel: ConceptRelationship): void {
  const exists = edges.find(
    (e) => e.from === rel.from && e.to === rel.to && e.type === rel.type,
  );
  if (exists) {
    exists.weight = Math.max(exists.weight ?? 0, rel.weight ?? 0);
    exists.metadata = { ...(exists.metadata ?? {}), ...(rel.metadata ?? {}) };
    return;
  }
  edges.push({ weight: 0.5, ...rel });
}

export function relationshipsFrom(id: ConceptId, type?: ConceptRelationType): ConceptRelationship[] {
  return edges.filter((e) => e.from === id && (!type || e.type === type));
}

export function relationshipsTo(id: ConceptId, type?: ConceptRelationType): ConceptRelationship[] {
  return edges.filter((e) => e.to === id && (!type || e.type === type));
}

export function neighborhood(id: ConceptId, depth = 1): ConceptId[] {
  const seen = new Set<ConceptId>([id]);
  let frontier: ConceptId[] = [id];
  for (let d = 0; d < depth; d++) {
    const next: ConceptId[] = [];
    for (const node of frontier) {
      for (const e of edges) {
        const neighbor = e.from === node ? e.to : e.to === node ? e.from : null;
        if (neighbor && !seen.has(neighbor)) {
          seen.add(neighbor);
          next.push(neighbor);
        }
      }
    }
    frontier = next;
  }
  seen.delete(id);
  return [...seen];
}

export function allRelationships(): ConceptRelationship[] {
  return [...edges];
}

export function _resetRelationshipsForTests() {
  edges.length = 0;
}
