/**
 * Note Search — filters.
 *
 * Declarative filter model consumed by ranking and the sidebar. Kept
 * data-shaped so filters can round-trip through URL search params.
 */

import type { IndexedDoc, SearchSource } from "./search-index";

export type SearchFilters = {
  sources?: SearchSource[];
  subject_id?: string;
  chapter_id?: string;
  topic?: string;
  tags?: string[];
  concept_ids?: string[];
  origin?: IndexedDoc["origin"];
  pinned?: boolean;
  ai_generated?: boolean;
  reader_imported?: boolean;
  recent_days?: number;
  updated_after?: string;      // ISO
  updated_before?: string;     // ISO
  revision_status?: "due" | "upcoming" | "fresh";
};

export function applyFilters(docs: IndexedDoc[], f: SearchFilters, now = Date.now()): IndexedDoc[] {
  const after = f.updated_after ? Date.parse(f.updated_after) : undefined;
  const before = f.updated_before ? Date.parse(f.updated_before) : undefined;
  const recentCutoff = f.recent_days ? now - f.recent_days * 86_400_000 : undefined;

  return docs.filter(d => {
    if (f.sources && !f.sources.includes(d.source)) return false;
    if (f.subject_id && d.subject_id !== f.subject_id) return false;
    if (f.chapter_id && d.chapter_id !== f.chapter_id) return false;
    if (f.topic && d.topic !== f.topic) return false;
    if (f.origin && d.origin !== f.origin) return false;
    if (typeof f.pinned === "boolean" && !!d.pinned !== f.pinned) return false;
    if (f.ai_generated && d.origin !== "ai") return false;
    if (f.reader_imported && d.origin !== "reader-selection") return false;
    if (f.tags && !f.tags.every(t => d.tags?.includes(t))) return false;
    if (f.concept_ids && !f.concept_ids.some(c => d.concept_ids?.includes(c))) return false;
    const t = Date.parse(d.updated_at);
    if (after && !(t >= after)) return false;
    if (before && !(t <= before)) return false;
    if (recentCutoff && !(t >= recentCutoff)) return false;
    return true;
  });
}
