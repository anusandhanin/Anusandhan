/**
 * Reader Grounding Cache.
 *
 * In-memory LRU keyed on user + note + chapter + query hash. Invalidated
 * explicitly on chapter change, KG mutation, note change, flashcard change
 * and revision change. Reuses the shape of `@/lib/grounding` cache but
 * scoped to the Reader so we never fight for entries with the main
 * GroundingEngine cache.
 */

import type { GroundingPackage } from "./reader-grounding";

const MAX_ENTRIES = 64;
const store = new Map<string, { value: GroundingPackage; at: number }>();

function makeKey(k: {
  user_id: string;
  note_id: string;
  chapter_id?: string | null;
  query: string;
}): string {
  return [k.user_id, k.note_id, k.chapter_id ?? "-", k.query].join("|");
}

export function getGroundingCache(k: {
  user_id: string;
  note_id: string;
  chapter_id?: string | null;
  query: string;
}): GroundingPackage | null {
  const hit = store.get(makeKey(k));
  if (!hit) return null;
  hit.at = Date.now();
  return hit.value;
}

export function setGroundingCache(
  k: { user_id: string; note_id: string; chapter_id?: string | null; query: string },
  value: GroundingPackage,
): void {
  store.set(makeKey(k), { value, at: Date.now() });
  if (store.size > MAX_ENTRIES) {
    const oldest = [...store.entries()].sort((a, b) => a[1].at - b[1].at)[0]?.[0];
    if (oldest) store.delete(oldest);
  }
}

export type InvalidateReason =
  | "chapter_change" | "kg_change" | "note_change"
  | "flashcards_change" | "revision_change" | "manual";

export function invalidateGroundingCache(input: {
  user_id?: string;
  note_id?: string;
  reason: InvalidateReason;
}): number {
  let removed = 0;
  for (const key of [...store.keys()]) {
    const [uid, note] = key.split("|");
    if (input.user_id && uid !== input.user_id) continue;
    if (input.note_id && note !== input.note_id) continue;
    store.delete(key);
    removed += 1;
  }
  return removed;
}

export function _resetGroundingCacheForTests(): void {
  store.clear();
}

export function getGroundingCacheStats(): { size: number; max: number } {
  return { size: store.size, max: MAX_ENTRIES };
}
