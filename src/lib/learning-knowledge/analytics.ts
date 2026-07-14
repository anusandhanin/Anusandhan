/**
 * Concept analytics — aggregates existing per-signal analytics into
 * concept-scoped views. No new tables, no new events: this reads only
 * from the evidence/state stores in this module which are themselves
 * projections of existing signals.
 */

import { conceptRegistry } from "./registry";
import { listEvidenceForUser } from "./evidence";
import { listUserState } from "./state";
import { relationshipsFrom, relationshipsTo } from "./relationships";
import type { Concept, ConceptEvidence, ConceptState } from "./types";

export interface ConceptAnalytics {
  concept: Concept;
  evidence?: ConceptEvidence;
  state: ConceptState;
}

function join(userId: string): ConceptAnalytics[] {
  const evByConcept = new Map<string, ConceptEvidence>();
  for (const ev of listEvidenceForUser(userId)) evByConcept.set(ev.conceptId, ev);
  return listUserState(userId)
    .map((s) => {
      const concept = conceptRegistry.get(s.conceptId);
      if (!concept) return null;
      return { concept, state: s, evidence: evByConcept.get(s.conceptId) };
    })
    .filter((x): x is ConceptAnalytics => Boolean(x));
}

export function mostLearnedConcepts(userId: string, limit = 10) {
  return join(userId).sort((a, b) => (b.evidence?.readingSeconds ?? 0) - (a.evidence?.readingSeconds ?? 0)).slice(0, limit);
}

export function weakestConcepts(userId: string, limit = 10) {
  return join(userId).sort((a, b) => a.state.mastery - b.state.mastery).slice(0, limit);
}

export function highestRetention(userId: string, limit = 10) {
  return join(userId).sort((a, b) => b.state.retention - a.state.retention).slice(0, limit);
}

export function highestMistakes(userId: string, limit = 10) {
  return join(userId).sort((a, b) => (b.evidence?.mistakes ?? 0) - (a.evidence?.mistakes ?? 0)).slice(0, limit);
}

export function mostRevised(userId: string, limit = 10) {
  return join(userId).sort((a, b) => (b.evidence?.revisionCount ?? 0) - (a.evidence?.revisionCount ?? 0)).slice(0, limit);
}

export function mostConnectedConcepts(limit = 10): Array<{ concept: Concept; connections: number }> {
  return conceptRegistry
    .list()
    .map((c) => ({ concept: c, connections: relationshipsFrom(c.id).length + relationshipsTo(c.id).length }))
    .sort((a, b) => b.connections - a.connections)
    .slice(0, limit);
}
