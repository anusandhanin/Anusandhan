/**
 * Lightweight in-process event bus for concept-scoped events. Consumers
 * that want to react to concept mastery / linking changes subscribe
 * here instead of scraping unrelated analytic streams.
 */

import type { ConceptId } from "./types";

export type KnowledgeEvent =
  | { name: "concept.registered"; conceptId: ConceptId; at: string }
  | { name: "concept.linked"; conceptId: ConceptId; contentType: string; contentId: string; at: string }
  | { name: "concept.evidence"; conceptId: ConceptId; userId: string; at: string }
  | { name: "concept.mastered"; conceptId: ConceptId; userId: string; at: string };

type Handler = (event: KnowledgeEvent) => void;
const handlers = new Set<Handler>();

export function publishKnowledgeEvent(event: KnowledgeEvent) {
  for (const h of handlers) {
    try { h(event); } catch { /* isolate */ }
  }
}

export function subscribeKnowledgeEvents(h: Handler): () => void {
  handlers.add(h);
  return () => handlers.delete(h);
}
