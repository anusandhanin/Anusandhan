/**
 * Smart Notes — canonical types + in-memory store.
 *
 * The store persists to `localStorage` for offline-first editing. A DB
 * adapter can slot behind `NotesStore` in a later slice without changing
 * callers. Pure data — no React, no editor coupling.
 */

export type NoteSourceRef = {
  document_id?: string;
  chapter_id?: string;
  topic?: string;
  paragraph_index?: number;
  selection_start?: number;
  selection_end?: number;
  reader_position?: number;
  quote?: string;
  kg_concept_ids?: string[];
  captured_at: string;
};

export type Note = {
  id: string;
  user_id: string;
  title: string;
  body: string;             // markdown source
  tags: string[];
  sources: NoteSourceRef[];
  pinned: boolean;
  created_at: string;
  updated_at: string;
  version: number;
};

const KEY = (u: string) => `anusandhan.notes.${u}`;

function readAll(userId: string): Record<string, Note> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(KEY(userId));
    return raw ? (JSON.parse(raw) as Record<string, Note>) : {};
  } catch { return {}; }
}

function writeAll(userId: string, all: Record<string, Note>): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(KEY(userId), JSON.stringify(all)); }
  catch { /* quota — ignore */ }
}

function genId(): string {
  return `note_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export class NotesStore {
  constructor(private userId: string) {}

  list(): Note[] {
    return Object.values(readAll(this.userId))
      .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updated_at.localeCompare(a.updated_at));
  }
  get(id: string): Note | null { return readAll(this.userId)[id] ?? null; }

  create(input: Partial<Note> & { title?: string; body?: string; sources?: NoteSourceRef[] }): Note {
    const now = new Date().toISOString();
    const note: Note = {
      id: input.id ?? genId(),
      user_id: this.userId,
      title: input.title ?? "Untitled",
      body: input.body ?? "",
      tags: input.tags ?? [],
      sources: input.sources ?? [],
      pinned: input.pinned ?? false,
      created_at: now,
      updated_at: now,
      version: 1,
    };
    const all = readAll(this.userId);
    all[note.id] = note;
    writeAll(this.userId, all);
    return note;
  }

  update(id: string, patch: Partial<Omit<Note, "id" | "user_id" | "created_at" | "version">>): Note | null {
    const all = readAll(this.userId);
    const prev = all[id];
    if (!prev) return null;
    const next: Note = {
      ...prev,
      ...patch,
      tags: patch.tags ?? prev.tags,
      sources: patch.sources ?? prev.sources,
      updated_at: new Date().toISOString(),
      version: prev.version + 1,
    };
    all[id] = next;
    writeAll(this.userId, all);
    return next;
  }

  delete(id: string): boolean {
    const all = readAll(this.userId);
    if (!all[id]) return false;
    delete all[id];
    writeAll(this.userId, all);
    return true;
  }

  setPinned(id: string, pinned: boolean): Note | null {
    return this.update(id, { pinned });
  }
}

const instances = new Map<string, NotesStore>();
export function getNotesStore(userId: string): NotesStore {
  let s = instances.get(userId);
  if (!s) { s = new NotesStore(userId); instances.set(userId, s); }
  return s;
}
export function _resetNotesStoreForTests(): void {
  instances.clear();
  if (typeof window !== "undefined") {
    try {
      for (const k of Object.keys(window.localStorage)) {
        if (k.startsWith("anusandhan.notes.")) window.localStorage.removeItem(k);
      }
    } catch { /* ignore */ }
  }
}
