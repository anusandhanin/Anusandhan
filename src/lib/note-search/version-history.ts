/**
 * Note Search — Version History / Time Machine façade.
 *
 * Coordinates snapshot creation, restore, branch, duplicate, compare and
 * merge over `VersionStore`. Publishes workflow events for every
 * lifecycle step — the UI shell (Time Machine panel) subscribes.
 */

import { publishVersionEvent, VERSION_EVENTS } from "./version-events";
import {
  versionStore,
  type NoteVersion,
  type SnapshotReason,
  type VersionEditor,
} from "./version-storage";
import { diffVersions, summarizeDiff, type DiffChunk, type DiffSummary } from "./version-compare";

const DAILY_MS = 24 * 60 * 60 * 1000;

export type SaveVersionInput = {
  user_id: string;
  note_id: string;
  title: string;
  body: string;
  tags?: string[];
  editor?: VersionEditor;
  source?: string;
  summary?: string;
  correlation_id?: string;
};

/** Called on every note save. Returns the new version record. */
export function recordSave(input: SaveVersionInput): NoteVersion {
  const parent = versionStore.latest(input.user_id, input.note_id);
  const version = versionStore.append({
    note_id: input.note_id,
    user_id: input.user_id,
    parent_id: parent?.id,
    kind: "save",
    editor: input.editor ?? "user",
    source: input.source,
    summary: input.summary,
    title: input.title,
    body: input.body,
    tags: input.tags ?? [],
  });
  publishVersionEvent({
    user_id: input.user_id,
    name: VERSION_EVENTS.VersionCreated,
    correlation_id: input.correlation_id,
    payload: {
      note_id: input.note_id,
      version_id: version.id,
      editor: version.editor,
      source: version.source,
    },
  });
  return version;
}

export type SnapshotInput = SaveVersionInput & { reason: SnapshotReason };

/** Explicit snapshot (daily, before AI rewrite, before merge, etc.). */
export function recordSnapshot(input: SnapshotInput): NoteVersion {
  const parent = versionStore.latest(input.user_id, input.note_id);
  if (input.reason === "daily" && parent && parent.snapshot_reason === "daily") {
    const age = Date.now() - Date.parse(parent.created_at);
    if (age < DAILY_MS) return parent;   // dedupe daily snapshots within 24h
  }
  const version = versionStore.append({
    note_id: input.note_id,
    user_id: input.user_id,
    parent_id: parent?.id,
    kind: "snapshot",
    editor: input.editor ?? "system",
    source: input.source,
    summary: input.summary ?? `snapshot:${input.reason}`,
    snapshot_reason: input.reason,
    title: input.title,
    body: input.body,
    tags: input.tags ?? [],
  });
  publishVersionEvent({
    user_id: input.user_id,
    name: VERSION_EVENTS.SnapshotCreated,
    correlation_id: input.correlation_id,
    payload: {
      note_id: input.note_id,
      version_id: version.id,
      reason: input.reason,
    },
  });
  return version;
}

export function listVersions(userId: string, noteId: string): NoteVersion[] {
  return versionStore.list(userId, noteId);
}

export function openVersion(userId: string, noteId: string, versionId: string): NoteVersion | null {
  return versionStore.get(userId, noteId, versionId);
}

export type CompareResult = {
  chunks: DiffChunk[];
  summary: DiffSummary;
  from: NoteVersion;
  to: NoteVersion;
};

export function compareVersions(input: {
  user_id: string;
  note_id: string;
  from_id: string;
  to_id: string;
  correlation_id?: string;
}): CompareResult | null {
  const from = versionStore.get(input.user_id, input.note_id, input.from_id);
  const to = versionStore.get(input.user_id, input.note_id, input.to_id);
  if (!from || !to) return null;
  const chunks = diffVersions(from, to);
  const summary = summarizeDiff(chunks);
  publishVersionEvent({
    user_id: input.user_id,
    name: VERSION_EVENTS.VersionCompared,
    correlation_id: input.correlation_id,
    payload: {
      note_id: input.note_id,
      from_id: from.id,
      to_id: to.id,
      summary,
    },
  });
  return { chunks, summary, from, to };
}

export type RestoreResult = { restored_from: NoteVersion; new_version: NoteVersion };

/** Restore a prior version as the new head. Preserves history. */
export function restoreVersion(input: {
  user_id: string;
  note_id: string;
  version_id: string;
  editor?: VersionEditor;
  correlation_id?: string;
}): RestoreResult | null {
  const source = versionStore.get(input.user_id, input.note_id, input.version_id);
  if (!source) return null;
  const parent = versionStore.latest(input.user_id, input.note_id);
  const created = versionStore.append({
    note_id: input.note_id,
    user_id: input.user_id,
    parent_id: parent?.id,
    kind: "restore",
    editor: input.editor ?? "user",
    source: `restore:${source.id}`,
    summary: `Restored version ${source.id}`,
    title: source.title,
    body: source.body,
    tags: source.tags,
  });
  publishVersionEvent({
    user_id: input.user_id,
    name: VERSION_EVENTS.VersionRestored,
    correlation_id: input.correlation_id,
    payload: {
      note_id: input.note_id,
      restored_from: source.id,
      new_version_id: created.id,
    },
  });
  return { restored_from: source, new_version: created };
}

/** Duplicate a version into a new note id (caller supplies the id). */
export function duplicateVersion(input: {
  user_id: string;
  note_id: string;
  version_id: string;
  new_note_id: string;
}): NoteVersion | null {
  const src = versionStore.get(input.user_id, input.note_id, input.version_id);
  if (!src) return null;
  return versionStore.append({
    note_id: input.new_note_id,
    user_id: input.user_id,
    kind: "save",
    editor: "user",
    source: `duplicate:${src.id}`,
    summary: `Duplicated from ${input.note_id}`,
    title: src.title,
    body: src.body,
    tags: src.tags,
  });
}

/** Branch: like duplicate but keeps a reference to the source branch. */
export function branchVersion(input: {
  user_id: string;
  note_id: string;
  version_id: string;
  new_note_id: string;
}): NoteVersion | null {
  const src = versionStore.get(input.user_id, input.note_id, input.version_id);
  if (!src) return null;
  return versionStore.append({
    note_id: input.new_note_id,
    user_id: input.user_id,
    parent_id: src.id,
    kind: "branch",
    editor: "user",
    source: `branch:${input.note_id}:${src.id}`,
    summary: `Branched from ${input.note_id}`,
    title: src.title,
    body: src.body,
    tags: src.tags,
  });
}
