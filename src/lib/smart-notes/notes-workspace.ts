/**
 * Smart Notes — workspace panel bridge.
 *
 * Registers Notes as a dynamic Study Workspace panel and exposes the
 * high-level actions the shell wires to shortcuts / palette / reader.
 * Reuses the existing Study Workspace state and event bus.
 */

import { registerPanel, getWorkspaceState } from "@/lib/study-workspace";
import { getNotesStore, type Note, type NoteSourceRef } from "./notes-store";
import {
  emptyTabsState, openTab, closeTab, pinTab, reorderTabs, restoreLastClosed,
  setActive, markDirty, updateTabPosition, type NoteTabsState,
} from "./notes-tabs";
import { defaultNotesLayout, setSplit, setMode, setLeftRatio, type NotesLayout } from "./notes-layout";
import { publishNoteEvent, NOTE_EVENTS } from "./notes-events";
import { indexNote, removeFromIndex, rebuildIndex, searchNotes } from "./notes-search-index";
import { scheduleAutosave, flushAutosave, readDraft } from "./notes-autosave";

// ---------- Panel registration ----------

registerPanel({
  id: "notes",
  title: "Notes",
  defaultDock: "right",
  defaultSize: 30,
  category: "notes",
  lazy: true,
});

// ---------- Persistence ----------

type NotesWorkspaceSnapshot = { tabs: NoteTabsState; layout: NotesLayout };
const WS_KEY = (u: string) => `anusandhan.notes.workspace.${u}`;

function loadSnapshot(userId: string): NotesWorkspaceSnapshot {
  if (typeof window === "undefined") return { tabs: emptyTabsState(), layout: defaultNotesLayout() };
  try {
    const raw = window.localStorage.getItem(WS_KEY(userId));
    if (raw) return JSON.parse(raw) as NotesWorkspaceSnapshot;
  } catch { /* ignore */ }
  return { tabs: emptyTabsState(), layout: defaultNotesLayout() };
}

function saveSnapshot(userId: string, snap: NotesWorkspaceSnapshot): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(WS_KEY(userId), JSON.stringify(snap)); }
  catch { /* ignore */ }
}

// ---------- Workspace controller ----------

type Listener = () => void;

export class NotesWorkspace {
  private snap: NotesWorkspaceSnapshot;
  private listeners = new Set<Listener>();

  constructor(private userId: string) {
    this.snap = loadSnapshot(userId);
    rebuildIndex(getNotesStore(userId).list());
  }

  subscribe = (fn: Listener): (() => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };
  getSnapshot = (): NotesWorkspaceSnapshot => this.snap;

  private commit(next: NotesWorkspaceSnapshot): void {
    this.snap = next;
    saveSnapshot(this.userId, next);
    for (const l of this.listeners) l();
  }

  // ----- Note CRUD -----

  createNote(input?: Partial<Note> & { sources?: NoteSourceRef[] }): Note {
    const note = getNotesStore(this.userId).create(input ?? {});
    indexNote(note);
    publishNoteEvent({
      user_id: this.userId, note_id: note.id, name: NOTE_EVENTS.Created,
      payload: { has_source: (note.sources?.length ?? 0) > 0 },
    });
    this.open(note.id);
    return note;
  }

  deleteNote(note_id: string): void {
    getNotesStore(this.userId).delete(note_id);
    removeFromIndex(note_id);
    this.commit({ ...this.snap, tabs: closeTab(this.snap.tabs, note_id) });
    publishNoteEvent({ user_id: this.userId, note_id, name: NOTE_EVENTS.Deleted });
  }

  updateBody(note_id: string, body: string, patch?: Partial<Pick<Note, "title" | "tags">>): void {
    scheduleAutosave(this.userId, note_id, { body, ...(patch ?? {}) });
    this.commit({ ...this.snap, tabs: markDirty(this.snap.tabs, note_id, true) });
    // Reindex against the in-flight patch so search reflects unsaved edits.
    const current = getNotesStore(this.userId).get(note_id);
    if (current) indexNote({ ...current, body, ...(patch ?? {}) });
  }

  save(note_id: string): void {
    flushAutosave(this.userId, note_id);
    this.commit({ ...this.snap, tabs: markDirty(this.snap.tabs, note_id, false) });
    const note = getNotesStore(this.userId).get(note_id);
    if (note) publishNoteEvent({ user_id: this.userId, note_id, name: NOTE_EVENTS.Saved });
  }

  setPinned(note_id: string, pinned: boolean): void {
    getNotesStore(this.userId).setPinned(note_id, pinned);
    publishNoteEvent({
      user_id: this.userId, note_id,
      name: pinned ? NOTE_EVENTS.Pinned : NOTE_EVENTS.Unpinned,
    });
  }

  // ----- Tabs -----

  open(note_id: string): void {
    this.commit({ ...this.snap, tabs: openTab(this.snap.tabs, note_id) });
    publishNoteEvent({ user_id: this.userId, note_id, name: NOTE_EVENTS.Opened });
    // Ensure Notes panel is docked in.
    getWorkspaceState(this.userId).openPanel("notes", "right", 30);
  }

  close(note_id: string): void {
    flushAutosave(this.userId, note_id);
    this.commit({ ...this.snap, tabs: closeTab(this.snap.tabs, note_id) });
    publishNoteEvent({ user_id: this.userId, note_id, name: NOTE_EVENTS.Closed });
  }

  reorder(from: number, to: number): void {
    this.commit({ ...this.snap, tabs: reorderTabs(this.snap.tabs, from, to) });
  }
  pinTab(note_id: string, pinned: boolean): void {
    this.commit({ ...this.snap, tabs: pinTab(this.snap.tabs, note_id, pinned) });
    this.setPinned(note_id, pinned);
  }
  activate(note_id: string): void {
    this.commit({ ...this.snap, tabs: setActive(this.snap.tabs, note_id) });
  }
  restoreLastClosed(): string | null {
    const { state, note_id } = restoreLastClosed(this.snap.tabs);
    this.commit({ ...this.snap, tabs: state });
    if (note_id) publishNoteEvent({ user_id: this.userId, note_id, name: NOTE_EVENTS.Opened });
    return note_id;
  }
  rememberPosition(note_id: string, scroll?: number, cursor?: number): void {
    this.commit({ ...this.snap, tabs: updateTabPosition(this.snap.tabs, note_id, scroll, cursor) });
  }

  // ----- Layout -----

  setSplit(split: NotesLayout["split"]): void { this.commit({ ...this.snap, layout: setSplit(this.snap.layout, split) }); }
  setMode(mode: NotesLayout["mode"]): void { this.commit({ ...this.snap, layout: setMode(this.snap.layout, mode) }); }
  setLeftRatio(r: number): void { this.commit({ ...this.snap, layout: setLeftRatio(this.snap.layout, r) }); }

  // ----- Reader integration -----

  createFromReaderSelection(input: {
    quote: string;
    document_id?: string;
    chapter_id?: string;
    topic?: string;
    paragraph_index?: number;
    selection_start?: number;
    selection_end?: number;
    reader_position?: number;
    kg_concept_ids?: string[];
    title?: string;
  }): Note {
    const source: NoteSourceRef = {
      document_id: input.document_id,
      chapter_id: input.chapter_id,
      topic: input.topic,
      paragraph_index: input.paragraph_index,
      selection_start: input.selection_start,
      selection_end: input.selection_end,
      reader_position: input.reader_position,
      quote: input.quote,
      kg_concept_ids: input.kg_concept_ids,
      captured_at: new Date().toISOString(),
    };
    const body = `> ${input.quote}\n\n`;
    const title = input.title ?? (input.topic ?? "Note from reading");
    return this.createNote({ title, body, sources: [source] });
  }

  // ----- Recovery -----

  recoverDraft(note_id: string): string | null {
    return readDraft(this.userId, note_id);
  }

  // ----- Search -----

  search(query: string): Note[] {
    const hits = searchNotes(query);
    const store = getNotesStore(this.userId);
    return hits.map((h) => store.get(h.note_id)).filter((n): n is Note => !!n);
  }
}

const instances = new Map<string, NotesWorkspace>();
export function getNotesWorkspace(userId: string): NotesWorkspace {
  let w = instances.get(userId);
  if (!w) { w = new NotesWorkspace(userId); instances.set(userId, w); }
  return w;
}
export function _resetNotesWorkspaceForTests(): void {
  instances.clear();
  if (typeof window !== "undefined") {
    try {
      for (const k of Object.keys(window.localStorage)) {
        if (k.startsWith("anusandhan.notes.workspace.")) window.localStorage.removeItem(k);
      }
    } catch { /* ignore */ }
  }
}
