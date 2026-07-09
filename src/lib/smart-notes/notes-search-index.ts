/**
 * Smart Notes — incremental search index.
 *
 * Trigram-ish token index over title, body, tags, and source snippets.
 * Deterministic and cheap so updates run inline with autosave.
 */

import type { Note } from "./notes-store";

type PostingEntry = { note_id: string; score: number };
const index = new Map<string, Map<string, number>>(); // token -> note_id -> weight

function tokens(input: string): string[] {
  return input.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((t) => t.length >= 2);
}

function ingest(noteId: string, text: string, weight: number): void {
  for (const t of new Set(tokens(text))) {
    let bucket = index.get(t);
    if (!bucket) { bucket = new Map(); index.set(t, bucket); }
    bucket.set(noteId, (bucket.get(noteId) ?? 0) + weight);
  }
}

function purge(noteId: string): void {
  for (const [t, bucket] of index) {
    if (bucket.delete(noteId) && bucket.size === 0) index.delete(t);
  }
}

export function indexNote(note: Note): void {
  purge(note.id);
  ingest(note.id, note.title, 3);
  ingest(note.id, note.body, 1);
  ingest(note.id, note.tags.join(" "), 2);
  for (const s of note.sources) if (s.quote) ingest(note.id, s.quote, 1.5);
}

export function removeFromIndex(noteId: string): void { purge(noteId); }

export function searchNotes(query: string, limit = 20): PostingEntry[] {
  const q = tokens(query);
  if (!q.length) return [];
  const scores = new Map<string, number>();
  for (const term of q) {
    const bucket = index.get(term);
    if (!bucket) continue;
    for (const [noteId, w] of bucket) scores.set(noteId, (scores.get(noteId) ?? 0) + w);
  }
  return [...scores.entries()]
    .map(([note_id, score]) => ({ note_id, score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function rebuildIndex(notes: Note[]): void {
  index.clear();
  for (const n of notes) indexNote(n);
}

export function _resetSearchIndexForTests(): void { index.clear(); }
export function _indexSizeForTests(): number { return index.size; }
