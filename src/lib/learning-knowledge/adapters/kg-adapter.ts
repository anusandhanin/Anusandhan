/**
 * KG adapter — projects Concept-typed entities from the existing
 * KnowledgeGraphEngine (src/lib/kg) into the canonical Concept registry.
 *
 * Called on demand (e.g. after corpus import). No mutation of the
 * underlying KG occurs.
 */

import type { KnowledgeGraphEngine } from "@/lib/kg";
import type { KGEntity } from "@/lib/kg/types";
import { registerConcept } from "../registry";
import { connectConcepts } from "../relationships";
import type { Concept, ConceptId, ConceptRelationType } from "../types";
import { conceptIdFromTitle } from "../util";

const RELATION_MAP: Partial<Record<string, ConceptRelationType>> = {
  requires: "prerequisite",
  prerequisite: "prerequisite",
  related_to: "related_to",
  part_of: "parent_topic",
  belongs_to: "parent_topic",
  explains: "explains",
  derived_from: "derived_from",
  same_formula: "formula_for",
  same_concept: "related_to",
  example_of: "application_of",
  used_in: "application_of",
  commonly_confused_with: "confused_with",
  opposite_of: "opposite_of",
  appears_in: "appears_together",
  tested_in: "exam_cluster",
};

export function importConceptsFromKG(engine: KnowledgeGraphEngine): Concept[] {
  const conceptEntities = engine.graph.allEntities().filter((e: KGEntity) => e.type === "Concept" || e.type === "Definition" || e.type === "Formula" || e.type === "Theorem");
  const created: Concept[] = [];
  const idByEntityId = new Map<string, ConceptId>();

  for (const e of conceptEntities) {
    const id = conceptIdFromTitle(e.title);
    idByEntityId.set(e.id, id);
    const concept = registerConcept({
      id,
      title: e.title,
      slug: e.slug,
      summary: e.summary,
      explanation: e.description,
      subject: e.metadata.subject,
      chapter: e.metadata.chapter,
      topic: e.metadata.topic,
      difficulty: normalizeDifficulty(e.metadata.difficulty),
      keywords: e.metadata.tags ?? [],
      examRelevance: e.metadata.exam ? [{ exam: e.metadata.exam, weight: e.qualityScore }] : [],
      formulae: e.type === "Formula" ? [e.title] : [],
      sourceRefs: [{ system: "kg", id: e.id }],
      metadata: { kgType: e.type, ...(e.metadata.extra ?? {}) },
    });
    created.push(concept);
  }

  for (const rel of engine.graph.allRelations()) {
    const from = idByEntityId.get(rel.fromId);
    const to = idByEntityId.get(rel.toId);
    if (!from || !to) continue;
    const type = RELATION_MAP[rel.type];
    if (!type) continue;
    connectConcepts({ from, to, type, weight: rel.confidence });
  }

  return created;
}

function normalizeDifficulty(d?: string): Concept["difficulty"] {
  switch (d) {
    case "easy":
    case "medium":
    case "hard":
    case "expert":
      return d;
    default:
      return undefined;
  }
}
