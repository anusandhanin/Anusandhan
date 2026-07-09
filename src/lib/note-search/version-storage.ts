/**
 * Note Search — version storage (offline-first).
 *
 * Append-only log of note versions persisted in `localStorage`. A DB
 * adapter can replace this without changing callers. The store is pure
 * data — no React, no event publishing (events are emitted by the
 * `version-history` façade so tests can exercise storage in isolation).
 */

export type VersionKind = "save" | "snapshot" | "restore" | "branch";
export type VersionEditor = "user" | "ai" | "system";
export type SnapshotReason =
  | "manual"
  | "daily"
  | "before-ai-rewrite"
  | "before-merge"
  | "before-delete"
  | "before-import";

export type NoteVersion = {
  id: string;
  note_id: string;
  user_id: string;
  parent_id?: string;
  kind: VersionKind;
  editor: VersionEditor;
  source?: string;                // "reader-import", "raman", "manual", ...
  summary?: string;
  snapshot_reason?: SnapshotReason;
  title: string;
  body: string;
  tags: string[];
  created_at: string;
  size_bytes: number;
};

const KEY = (uid: string, noteId: string) =>
  `anusandhan.versions.${uid}.${noteId}`;

function readAll(uid: string, noteId: string): NoteVersion[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY(uid, noteId));
    return raw ? (JSON.parse(raw) as NoteVersion[]) : [];
  } catch { return []; }
}

function writeAll(uid: string, noteId: string, list: NoteVersion[]): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(KEY(uid, noteId), JSON.stringify(list)); }
  catch { /* quota */ }
}

function genId(): string {
  return `ver_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export class VersionStore {
  list(uid: string, noteId: string): NoteVersion[] {
    return readAll(uid, noteId).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  get(uid: string, noteId: string, versionId: string): NoteVersion | null {
    return readAll(uid, noteId).find(v => v.id === versionId) ?? null;
  }

  latest(uid: string, noteId: string): NoteVersion | null {
    return this.list(uid, noteId)[0] ?? null;
  }

  append(input: Omit<NoteVersion, "id" | "created_at" | "size_bytes">): NoteVersion {
    const body = input.body ?? "";
    const version: NoteVersion = {
      ...input,
      id: genId(),
      created_at: new Date().toISOString(),
      size_bytes: body.length + (input.title?.length ?? 0),
    };
    const all = readAll(input.user_id, input.note_id);
    all.push(version);
    writeAll(input.user_id, input.note_id, all);
    return version;
  }

  purge(uid: string, noteId: string): void {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(KEY(uid, noteId));
  }
}

export const versionStore = new VersionStore();
