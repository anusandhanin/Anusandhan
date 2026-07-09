/**
 * Smart Notes — autosave coordinator.
 *
 * Debounced background saver with crash-recovery drafts. Never blocks
 * typing. Emits `note.autosaved` and `note.saved` via `publishNoteEvent`.
 */

import { getNotesStore, type NoteSourceRef } from "./notes-store";
import { NOTE_EVENTS, publishNoteEvent } from "./notes-events";

type Pending = {
  timer: ReturnType<typeof setTimeout>;
  payload: { title?: string; body?: string; tags?: string[]; sources?: NoteSourceRef[] };
};

const pending = new Map<string, Pending>();
const DRAFT_KEY = (u: string, n: string) => `anusandhan.notes.draft.${u}.${n}`;

export function stashDraft(userId: string, noteId: string, body: string): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(DRAFT_KEY(userId, noteId), body); }
  catch { /* ignore */ }
}
export function readDraft(userId: string, noteId: string): string | null {
  if (typeof window === "undefined") return null;
  try { return window.localStorage.getItem(DRAFT_KEY(userId, noteId)); }
  catch { return null; }
}
export function clearDraft(userId: string, noteId: string): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(DRAFT_KEY(userId, noteId)); }
  catch { /* ignore */ }
}

export function scheduleAutosave(
  userId: string,
  noteId: string,
  patch: Pending["payload"],
  delayMs = 600,
): void {
  const prev = pending.get(noteId);
  if (prev) clearTimeout(prev.timer);
  if (patch.body !== undefined) stashDraft(userId, noteId, patch.body);

  const merged = { ...(prev?.payload ?? {}), ...patch };
  const timer = setTimeout(() => {
    pending.delete(noteId);
    const t0 = Date.now();
    const updated = getNotesStore(userId).update(noteId, merged);
    if (updated) {
      clearDraft(userId, noteId);
      publishNoteEvent({
        user_id: userId, note_id: noteId, name: NOTE_EVENTS.Autosaved,
        payload: { latency_ms: Date.now() - t0, version: updated.version },
      });
      publishNoteEvent({
        user_id: userId, note_id: noteId, name: NOTE_EVENTS.Updated,
        payload: { version: updated.version },
      });
    }
  }, delayMs);
  pending.set(noteId, { timer, payload: merged });
}

export function flushAutosave(userId: string, noteId: string): void {
  const p = pending.get(noteId);
  if (!p) return;
  clearTimeout(p.timer);
  pending.delete(noteId);
  const updated = getNotesStore(userId).update(noteId, p.payload);
  if (updated) {
    clearDraft(userId, noteId);
    publishNoteEvent({
      user_id: userId, note_id: noteId, name: NOTE_EVENTS.Saved,
      payload: { forced: true, version: updated.version },
    });
  }
}

export function hasPending(noteId: string): boolean { return pending.has(noteId); }
export function _resetAutosaveForTests(): void {
  for (const p of pending.values()) clearTimeout(p.timer);
  pending.clear();
}
