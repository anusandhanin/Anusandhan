/**
 * Knowledge Workspace — concept card cache.
 *
 * Aggregates the read-model needed to render a concept hovercard. The
 * source of truth is the Knowledge Graph; this module only caches the
 * projected view and normalises the shape callers depend on.
 */

export type ConceptCard = {
  concept_id: string;
  title: string;
  definition?: string;
  summary?: string;
  prerequisites: string[];      // concept ids
  related_concepts: string[];   // concept ids
  related_notes: string[];      // note ids
  related_pyqs: string[];
  related_mocks: string[];
  revision_status?: "due" | "upcoming" | "fresh" | "unknown";
  mastery?: number;             // 0..1
  updated_at: string;
};

type CacheEntry = { card: ConceptCard; expires_at: number };

const TTL_MS = 60_000;

class ConceptCardCache {
  private map = new Map<string, CacheEntry>();

  get(conceptId: string): ConceptCard | null {
    const e = this.map.get(conceptId);
    if (!e) return null;
    if (Date.now() > e.expires_at) { this.map.delete(conceptId); return null; }
    return e.card;
  }

  set(card: ConceptCard, ttl = TTL_MS): void {
    this.map.set(card.concept_id, { card, expires_at: Date.now() + ttl });
  }

  invalidate(conceptId: string): void { this.map.delete(conceptId); }
  reset(): void { this.map.clear(); }
}

export const conceptCardCache = new ConceptCardCache();

export type ConceptCardLoader = (conceptId: string) => Promise<ConceptCard | null>;

/**
 * Resolve a concept card by id. Consumers pass a loader that hits the
 * existing KG / retrieval layer — this module never talks to storage
 * directly. Result is cached for TTL_MS.
 */
export async function resolveConceptCard(
  conceptId: string,
  loader: ConceptCardLoader,
): Promise<ConceptCard | null> {
  const cached = conceptCardCache.get(conceptId);
  if (cached) return cached;
  const card = await loader(conceptId);
  if (card) conceptCardCache.set(card);
  return card;
}

export function emptyConceptCard(conceptId: string, title = conceptId): ConceptCard {
  return {
    concept_id: conceptId,
    title,
    prerequisites: [],
    related_concepts: [],
    related_notes: [],
    related_pyqs: [],
    related_mocks: [],
    revision_status: "unknown",
    updated_at: new Date().toISOString(),
  };
}
