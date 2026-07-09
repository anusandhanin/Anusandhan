/**
 * Knowledge Graph Integration (P7).
 *
 * Additive bus subscriber that turns learner activity into a lightweight
 * "concept touch graph": for every event carrying a `chapter_id` and/or
 * `concept_id`, record touch counts, last-seen timestamps, source
 * categories, and (chapter → concept) co-occurrence edges. Also emits a
 * derived `kg.concept.touched` event on the shared bus so downstream
 * consumers (mastery, recommendations, mission planner) can react
 * without knowing which producer fired.
 *
 * Zero infra dependencies. Fully in-memory. Idempotent — safe to call
 * `initializeKnowledgeGraphIntegration()` many times.
 */
import { eventBus, type EventRecord } from "@/lib/workflow";

const MAX_RECENT_TOUCHES = 500;

export type ConceptTouch = {
  concept_id: string;
  touches: number;
  last_seen: string;
  by_source: Record<string, number>;
  chapter_ids: string[];
};

export type ChapterTouch = {
  chapter_id: string;
  touches: number;
  last_seen: string;
  by_source: Record<string, number>;
  concept_ids: string[];
};

export type KGEdge = {
  from: string; // chapter_id
  to: string; // concept_id
  weight: number;
  last_seen: string;
};

type State = {
  concepts: Map<string, ConceptTouch>;
  chapters: Map<string, ChapterTouch>;
  edges: Map<string, KGEdge>;
  recent: Array<{
    at: string;
    source: string;
    event: string;
    chapter_id: string | null;
    concept_id: string | null;
    user_id: string | null;
    correlation_id?: string;
  }>;
  total_touches: number;
  started_at: string;
};

const state: State = {
  concepts: new Map(),
  chapters: new Map(),
  edges: new Map(),
  recent: [],
  total_touches: 0,
  started_at: new Date().toISOString(),
};

let installed = false;
let unsubscribe: (() => void) | null = null;

function strOrNull(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 ? v : null;
}

function pushUnique(list: string[], value: string, cap = 32): void {
  if (list.includes(value)) return;
  list.push(value);
  if (list.length > cap) list.shift();
}

function touchConcept(id: string, source: string, chapter: string | null, at: string): void {
  let c = state.concepts.get(id);
  if (!c) {
    c = { concept_id: id, touches: 0, last_seen: at, by_source: {}, chapter_ids: [] };
    state.concepts.set(id, c);
  }
  c.touches += 1;
  c.last_seen = at;
  c.by_source[source] = (c.by_source[source] ?? 0) + 1;
  if (chapter) pushUnique(c.chapter_ids, chapter);
}

function touchChapter(id: string, source: string, concept: string | null, at: string): void {
  let ch = state.chapters.get(id);
  if (!ch) {
    ch = { chapter_id: id, touches: 0, last_seen: at, by_source: {}, concept_ids: [] };
    state.chapters.set(id, ch);
  }
  ch.touches += 1;
  ch.last_seen = at;
  ch.by_source[source] = (ch.by_source[source] ?? 0) + 1;
  if (concept) pushUnique(ch.concept_ids, concept);
}

function touchEdge(chapter: string, concept: string, at: string): void {
  const key = `${chapter}→${concept}`;
  let e = state.edges.get(key);
  if (!e) {
    e = { from: chapter, to: concept, weight: 0, last_seen: at };
    state.edges.set(key, e);
  }
  e.weight += 1;
  e.last_seen = at;
}

export function initializeKnowledgeGraphIntegration(): void {
  if (installed) return;
  installed = true;

  unsubscribe = eventBus.subscribe("kg-integration:tap", (e: EventRecord) => {
    const p = (e.payload ?? {}) as Record<string, unknown>;
    const chapter_id = strOrNull(p.chapter_id);
    const concept_id = strOrNull(p.concept_id);
    if (!chapter_id && !concept_id) return;

    const at = e.timestamp ?? new Date().toISOString();
    const source = e.category ?? "unknown";
    state.total_touches += 1;

    if (concept_id) touchConcept(concept_id, source, chapter_id, at);
    if (chapter_id) touchChapter(chapter_id, source, concept_id, at);
    if (chapter_id && concept_id) touchEdge(chapter_id, concept_id, at);

    state.recent.push({
      at,
      source,
      event: e.name,
      chapter_id,
      concept_id,
      user_id: strOrNull(p.user_id),
      correlation_id: e.correlation_id,
    });
    if (state.recent.length > MAX_RECENT_TOUCHES) state.recent.shift();

    // Rebroadcast a derived signal so downstream consumers can subscribe
    // without knowing about individual producers. Guard against feedback
    // loops by filtering out our own derived name.
    if (e.name === "kg.concept.touched") return;
    void eventBus
      .publish({
        id: `kg_touch_${e.id}`,
        correlation_id: e.correlation_id,
        timestamp: new Date().toISOString(),
        category: "knowledge-graph",
        name: "kg.concept.touched",
        producer: "kg-integration",
        payload: {
          user_id: strOrNull(p.user_id),
          chapter_id,
          concept_id,
          from_event: e.name,
          from_category: source,
        },
        metadata: { forwarded_from: e.id },
        version: "1.0.0",
        status: "pending",
        priority: "normal",
        retry_count: 0,
      })
      .catch(() => {});
  });
}

export function teardownKnowledgeGraphIntegration(): void {
  try {
    unsubscribe?.();
  } catch {
    // ignore
  }
  unsubscribe = null;
  installed = false;
}

export function isKnowledgeGraphIntegrationInstalled(): boolean {
  return installed;
}

export function getKnowledgeGraphSnapshot(): {
  total_touches: number;
  concept_count: number;
  chapter_count: number;
  edge_count: number;
  started_at: string;
} {
  return {
    total_touches: state.total_touches,
    concept_count: state.concepts.size,
    chapter_count: state.chapters.size,
    edge_count: state.edges.size,
    started_at: state.started_at,
  };
}

export function getConceptTouch(concept_id: string): ConceptTouch | undefined {
  return state.concepts.get(concept_id);
}

export function getChapterTouch(chapter_id: string): ChapterTouch | undefined {
  return state.chapters.get(chapter_id);
}

export function listTopConcepts(limit = 20): ConceptTouch[] {
  return [...state.concepts.values()]
    .sort((a, b) => b.touches - a.touches)
    .slice(0, limit);
}

export function listTopChapters(limit = 20): ChapterTouch[] {
  return [...state.chapters.values()]
    .sort((a, b) => b.touches - a.touches)
    .slice(0, limit);
}

export function listEdges(limit = 100): KGEdge[] {
  return [...state.edges.values()]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, limit);
}

export function getRecentTouches(limit = 50) {
  return state.recent.slice(-limit).reverse();
}

export function resetKnowledgeGraphIntegration(): void {
  state.concepts.clear();
  state.chapters.clear();
  state.edges.clear();
  state.recent.length = 0;
  state.total_touches = 0;
  state.started_at = new Date().toISOString();
}
