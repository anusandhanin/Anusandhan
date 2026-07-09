/**
 * Note Search — ranking + fusion.
 *
 * Combines local keyword hits (SearchIndex) with results from the
 * existing Hybrid Retrieval Engine. Retrieval calls are injected via a
 * loader so this module remains storage-agnostic and testable.
 */

import { publishVersionEvent, VERSION_EVENTS } from "./version-events";
import { applyFilters, type SearchFilters } from "./search-filters";
import {
  searchIndex,
  type IndexedDoc,
  type SearchSource,
} from "./search-index";

export const SEARCH_MODES = [
  "keyword",
  "semantic",
  "concept",
  "hybrid",
  "recent",
  "pinned",
  "phrase",
] as const;

export type SearchMode = (typeof SEARCH_MODES)[number];

export type SearchQuery = {
  user_id: string;
  q: string;
  mode?: SearchMode;
  filters?: SearchFilters;
  limit?: number;
  correlation_id?: string;
};

export type SearchHit = {
  doc: IndexedDoc;
  score: number;
  preview: string;
  matches: Array<{ start: number; end: number }>;
  sources: Array<"keyword" | "semantic" | "concept">;
};

/**
 * External semantic hit contributed by the Hybrid Retrieval Engine.
 * Callers project retrieval results into this shape.
 */
export type SemanticHit = {
  doc: IndexedDoc;
  score: number;              // 0..1
  origin: "semantic" | "concept";
};

export type SemanticRetriever = (q: SearchQuery) => Promise<SemanticHit[]>;

const PREVIEW_LEN = 220;

function buildPreview(body: string, q: string): { preview: string; matches: Array<{ start: number; end: number }> } {
  if (!body) return { preview: "", matches: [] };
  const needle = q.trim().toLowerCase();
  const hay = body.toLowerCase();
  if (!needle) return { preview: body.slice(0, PREVIEW_LEN), matches: [] };
  const idx = hay.indexOf(needle);
  const start = idx >= 0 ? Math.max(0, idx - 60) : 0;
  const preview = body.slice(start, start + PREVIEW_LEN);
  const matches = idx >= 0 ? [{ start: idx - start, end: idx - start + needle.length }] : [];
  return { preview, matches };
}

function recencyBoost(iso: string, now = Date.now()): number {
  const t = Date.parse(iso);
  if (!t) return 0;
  const days = Math.max(0, (now - t) / 86_400_000);
  return Math.max(0, 1 - Math.min(days, 30) / 30) * 0.3;
}

function sourceBoost(source: SearchSource): number {
  if (source === "note" || source === "ai-note") return 0.15;
  if (source === "concept") return 0.1;
  return 0;
}

export async function runSearch(
  query: SearchQuery,
  retriever?: SemanticRetriever,
): Promise<SearchHit[]> {
  const start = performance.now();
  const mode: SearchMode = query.mode ?? "hybrid";
  const limit = query.limit ?? 25;
  const q = query.q.trim();

  let candidates: IndexedDoc[] = [];
  const scores = new Map<string, number>();
  const sourcesById = new Map<string, Set<"keyword" | "semantic" | "concept">>();

  const bump = (id: string, s: number, from: "keyword" | "semantic" | "concept") => {
    scores.set(id, (scores.get(id) ?? 0) + s);
    const set = sourcesById.get(id) ?? new Set();
    set.add(from);
    sourcesById.set(id, set);
  };

  if (mode === "recent") {
    candidates = searchIndex.values().sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  } else if (mode === "pinned") {
    candidates = searchIndex.values().filter(d => d.pinned);
  } else {
    // keyword contribution
    if (mode === "keyword" || mode === "hybrid" || mode === "phrase") {
      for (const [id, s] of searchIndex.candidates(q)) {
        if (mode === "phrase" && !searchIndex.containsPhrase(id, q)) continue;
        bump(id, s, "keyword");
      }
    }
    // semantic / concept contribution
    if ((mode === "semantic" || mode === "hybrid" || mode === "concept") && retriever) {
      try {
        const hits = await retriever(query);
        for (const h of hits) {
          if (!searchIndex.get(h.doc.id)) searchIndex.upsert(h.doc);
          bump(h.doc.id, h.score * 3, h.origin);
        }
      } catch { /* retrieval optional */ }
    }
    candidates = [...scores.keys()]
      .map(id => searchIndex.get(id))
      .filter((d): d is IndexedDoc => !!d);
  }

  const filtered = applyFilters(candidates, query.filters ?? {});

  const scored: SearchHit[] = filtered.map(doc => {
    const base = scores.get(doc.id) ?? 0;
    const total = base + recencyBoost(doc.updated_at) + sourceBoost(doc.source) + (doc.pinned ? 0.1 : 0);
    const { preview, matches } = buildPreview(doc.body, q);
    return {
      doc,
      score: total,
      preview,
      matches,
      sources: [...(sourcesById.get(doc.id) ?? new Set(["keyword" as const]))],
    };
  });

  scored.sort((a, b) => b.score - a.score);
  const result = scored.slice(0, limit);

  const latency_ms = Math.round(performance.now() - start);
  publishVersionEvent({
    user_id: query.user_id,
    name: VERSION_EVENTS.SearchExecuted,
    correlation_id: query.correlation_id,
    payload: {
      q,
      mode,
      result_count: result.length,
      latency_ms,
      filters: query.filters ?? {},
    },
  });
  return result;
}

export function reportResultOpened(input: {
  user_id: string;
  hit: Pick<SearchHit, "doc" | "score">;
  correlation_id?: string;
}): void {
  publishVersionEvent({
    user_id: input.user_id,
    name: VERSION_EVENTS.SearchResultOpened,
    correlation_id: input.correlation_id,
    payload: {
      source: input.hit.doc.source,
      doc_id: input.hit.doc.id,
      native_id: input.hit.doc.native_id,
      score: input.hit.score,
    },
  });
}
