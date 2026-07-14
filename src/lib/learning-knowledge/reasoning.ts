/**
 * Concept reasoning — walks relationships to answer platform-level
 * questions like "what does a student need before mastering Acid Rain?".
 * Used by the Learning Intelligence Engine and Journey generator.
 */

import { conceptRegistry } from "./registry";
import { relationshipsFrom, relationshipsTo } from "./relationships";
import { getState } from "./state";
import type { ConceptId } from "./types";

export interface PrerequisiteChainNode {
  conceptId: ConceptId;
  distance: number;
  reason: "prerequisite" | "depends_on" | "parent_topic";
}

export function prerequisiteChain(id: ConceptId, maxDepth = 3): PrerequisiteChainNode[] {
  const seen = new Set<ConceptId>();
  const out: PrerequisiteChainNode[] = [];
  const walk = (node: ConceptId, distance: number) => {
    if (distance > maxDepth) return;
    for (const rel of relationshipsTo(node)) {
      if (rel.type !== "prerequisite" && rel.type !== "depends_on" && rel.type !== "parent_topic") continue;
      if (seen.has(rel.from)) continue;
      seen.add(rel.from);
      out.push({ conceptId: rel.from, distance, reason: rel.type as PrerequisiteChainNode["reason"] });
      walk(rel.from, distance + 1);
    }
    // Also honour prerequisites declared directly on the concept record.
    const c = conceptRegistry.get(node);
    for (const pre of c?.prerequisites ?? []) {
      if (seen.has(pre)) continue;
      seen.add(pre);
      out.push({ conceptId: pre, distance, reason: "prerequisite" });
      walk(pre, distance + 1);
    }
  };
  walk(id, 1);
  return out;
}

export function downstreamConcepts(id: ConceptId, maxDepth = 2): ConceptId[] {
  const seen = new Set<ConceptId>();
  const walk = (node: ConceptId, d: number) => {
    if (d > maxDepth) return;
    for (const rel of relationshipsFrom(node)) {
      if (rel.type !== "prerequisite" && rel.type !== "depends_on") continue;
      if (seen.has(rel.to)) continue;
      seen.add(rel.to);
      walk(rel.to, d + 1);
    }
  };
  walk(id, 1);
  return [...seen];
}

/** Given a weak concept, recommend which prerequisites to shore up first. */
export function recoveryRecommendations(userId: string, weakConceptId: ConceptId): ConceptId[] {
  const chain = prerequisiteChain(weakConceptId, 3);
  return chain
    .map((n) => ({ ...n, state: getState(userId, n.conceptId) }))
    .sort((a, b) => (a.state.mastery - b.state.mastery) || (a.distance - b.distance))
    .map((n) => n.conceptId);
}
