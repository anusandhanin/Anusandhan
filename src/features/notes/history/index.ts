/**
 * Version history — content-hashed snapshots. The store swaps in a
 * real backend later; the API here is what components use.
 */

import type { Note, NoteId } from "../types";

export interface VersionSnapshot {
  id: string;
  noteId: NoteId;
  at: number;
  hash: string;
  authorId?: string;
  label?: string;
  note: Note;
}

export interface Diff {
  addedBlocks: number;
  removedBlocks: number;
  changedBlocks: number;
}

function hash(note: Note): string {
  // Deliberately not cryptographic — this is a change-detection key.
  const s = JSON.stringify(note);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export function snapshot(note: Note, label?: string, authorId?: string): VersionSnapshot {
  return {
    id: `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    noteId: note.meta.id,
    at: Date.now(),
    hash: hash(note),
    authorId,
    label,
    note,
  };
}

export function diff(a: Note, b: Note): Diff {
  const aIds = new Set(a.blocks.map((x) => x.id));
  const bIds = new Set(b.blocks.map((x) => x.id));
  const addedBlocks = [...bIds].filter((id) => !aIds.has(id)).length;
  const removedBlocks = [...aIds].filter((id) => !bIds.has(id)).length;
  const aMap = new Map(a.blocks.map((x) => [x.id, x] as const));
  let changedBlocks = 0;
  for (const bb of b.blocks) {
    const aa = aMap.get(bb.id);
    if (aa && (aa.text ?? "") !== (bb.text ?? "")) changedBlocks += 1;
  }
  return { addedBlocks, removedBlocks, changedBlocks };
}

/** Branch = duplicate with a new NoteId, retaining lineage in a tag. */
export function branch(source: Note, newId: NoteId): Note {
  return {
    meta: {
      ...source.meta,
      id: newId,
      title: `${source.meta.title} (branch)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      tags: [...source.meta.tags, `branched-from:${source.meta.id}`],
    },
    blocks: source.blocks.map((b) => ({ ...b })),
  };
}

/** Three-way merge — last-writer-wins per block, biased to `mine`. */
export function merge(base: Note, mine: Note, theirs: Note): Note {
  const byId = new Map<string, typeof base.blocks[number]>();
  for (const b of base.blocks) byId.set(b.id, b);
  for (const b of theirs.blocks) byId.set(b.id, b);
  for (const b of mine.blocks) byId.set(b.id, b);
  return {
    meta: { ...mine.meta, updatedAt: Date.now() },
    blocks: Array.from(byId.values()),
  };
}
