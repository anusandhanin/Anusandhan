/**
 * Concept Registry — canonical in-memory concept store.
 *
 * Backed by adapters (see ./adapters). This is intentionally lightweight:
 * it is not another database. It caches canonical Concept records
 * hydrated from the existing Knowledge Graph, concept_memory rows, and
 * external content links so consumers have one place to ask "what does
 * the platform know about this concept?".
 */

import type { Concept, ConceptId } from "./types";
import { conceptIdFromTitle, mergeConcept, slugify } from "./util";

class ConceptRegistry {
  private byId = new Map<ConceptId, Concept>();
  private aliasIndex = new Map<string, ConceptId>();
  private listeners = new Set<(c: Concept) => void>();

  upsert(partial: Partial<Concept> & { title: string }): Concept {
    const id = partial.id ?? conceptIdFromTitle(partial.title);
    const now = new Date().toISOString();
    const base: Concept = {
      id,
      title: partial.title,
      slug: partial.slug ?? slugify(partial.title),
      aliases: [],
      prerequisites: [],
      learningOutcomes: [],
      commonMisconceptions: [],
      examples: [],
      applications: [],
      formulae: [],
      units: [],
      keywords: [],
      examRelevance: [],
      dependencies: [],
      relatedConcepts: [],
      sourceRefs: [],
      metadata: {},
      createdAt: now,
      updatedAt: now,
    };
    const existing = this.byId.get(id);
    const merged = existing ? mergeConcept(existing, partial) : mergeConcept(base, partial);
    this.byId.set(id, merged);
    this.index(merged);
    this.listeners.forEach((fn) => { try { fn(merged); } catch { /* isolate */ } });
    return merged;
  }

  get(id: ConceptId): Concept | undefined {
    return this.byId.get(id);
  }

  findByTitleOrAlias(term: string): Concept | undefined {
    const s = slugify(term);
    const direct = this.byId.get(`concept:${s}`);
    if (direct) return direct;
    const viaAlias = this.aliasIndex.get(s);
    return viaAlias ? this.byId.get(viaAlias) : undefined;
  }

  list(): Concept[] {
    return Array.from(this.byId.values());
  }

  subscribe(fn: (c: Concept) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private index(c: Concept) {
    this.aliasIndex.set(slugify(c.title), c.id);
    for (const alias of c.aliases) this.aliasIndex.set(slugify(alias), c.id);
    for (const kw of c.keywords) this.aliasIndex.set(slugify(kw), c.id);
  }
}

export const conceptRegistry = new ConceptRegistry();
export function registerConcept(partial: Partial<Concept> & { title: string }): Concept {
  return conceptRegistry.upsert(partial);
}
