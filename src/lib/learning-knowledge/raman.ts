/**
 * Concept-backed Raman helpers. Raman does not call these directly for
 * generation — it still uses its existing prompt/model pipeline. These
 * helpers assemble a concept-first *context bundle* that the Raman
 * experience layer can drop into any prompt: explain, compare, generate
 * examples, generate quiz, generate flashcards, etc.
 */

import { conceptRegistry } from "./registry";
import { relatedConcepts, conceptCluster } from "./retrieval";
import { prerequisiteChain } from "./reasoning";
import type { Concept, ConceptId } from "./types";

export interface RamanConceptContext {
  concept: Concept;
  prerequisites: Concept[];
  related: Concept[];
  cluster: Concept[];
  summary: string;
}

export function buildConceptContext(id: ConceptId): RamanConceptContext | null {
  const concept = conceptRegistry.get(id);
  if (!concept) return null;
  const pres = prerequisiteChain(id, 2)
    .map((n) => conceptRegistry.get(n.conceptId))
    .filter((c): c is Concept => Boolean(c));
  const rel = relatedConcepts(id, 1);
  const cluster = conceptCluster(id);
  return {
    concept,
    prerequisites: pres,
    related: rel,
    cluster,
    summary: renderSummary(concept, pres, rel),
  };
}

export function buildCompareContext(a: ConceptId, b: ConceptId) {
  return {
    a: buildConceptContext(a),
    b: buildConceptContext(b),
  };
}

function renderSummary(concept: Concept, pres: Concept[], rel: Concept[]): string {
  const lines = [`Concept: ${concept.title}`];
  if (concept.summary) lines.push(concept.summary);
  if (concept.formulae.length) lines.push(`Formulae: ${concept.formulae.join("; ")}`);
  if (pres.length) lines.push(`Prerequisites: ${pres.map((c) => c.title).join(", ")}`);
  if (rel.length) lines.push(`Related: ${rel.slice(0, 6).map((c) => c.title).join(", ")}`);
  if (concept.commonMisconceptions.length) lines.push(`Common mistakes: ${concept.commonMisconceptions.join("; ")}`);
  return lines.join("\n");
}
