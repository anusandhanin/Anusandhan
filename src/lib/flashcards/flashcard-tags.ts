/**
 * Flashcards — tag utilities.
 *
 * Lightweight helpers so the editor / sidebar can render tag chips without
 * duplicating logic. Tags are stored on the card as a `string[]`; this
 * module normalises and aggregates them.
 */

import type { Flashcard, FlashcardStore } from "./flashcard-store";

const TAG_RE = /^[a-z0-9][a-z0-9\-]{0,32}$/;

export function normalizeTag(raw: string): string | null {
  const t = raw.trim().toLowerCase().replace(/\s+/g, "-");
  return TAG_RE.test(t) ? t : null;
}

export function normalizeTags(raws: string[]): string[] {
  const out = new Set<string>();
  for (const r of raws) {
    const t = normalizeTag(r);
    if (t) out.add(t);
  }
  return [...out].sort();
}

export type TagFacet = { tag: string; count: number };

export function tagFacets(store: FlashcardStore): TagFacet[] {
  const counts = new Map<string, number>();
  for (const c of store.list({ include_archived: false })) {
    for (const t of c.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function tagSuggestions(store: FlashcardStore, prefix: string, limit = 8): string[] {
  const p = prefix.toLowerCase();
  return tagFacets(store)
    .filter(f => f.tag.startsWith(p))
    .slice(0, limit)
    .map(f => f.tag);
}

export function retagCard(store: FlashcardStore, id: string, tags: string[]): Flashcard | null {
  return store.update(id, { tags: normalizeTags(tags) });
}
