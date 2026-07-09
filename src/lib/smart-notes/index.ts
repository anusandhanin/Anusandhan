/**
 * Smart Notes — public surface.
 *
 * Additive Notes Workspace that lives as a dynamic panel inside the
 * existing Study Workspace. Reuses the shared Event Bus and Workflow
 * Engine; never duplicates the Reader or writes to the Knowledge Graph.
 */

export {
  type Note, type NoteSourceRef,
  NotesStore, getNotesStore, _resetNotesStoreForTests,
} from "./notes-store";

export {
  NOTE_EVENTS, publishNoteEvent, type NoteEventName,
} from "./notes-events";

export {
  type NoteTab, type NoteTabsState,
  emptyTabsState, openTab, closeTab, reorderTabs, pinTab, markDirty,
  restoreLastClosed, setActive, updateTabPosition,
} from "./notes-tabs";

export {
  type NotesLayout, type NotesSplit, type EditorMode,
  defaultNotesLayout, setSplit, setMode, setLeftRatio,
} from "./notes-layout";

export {
  scheduleAutosave, flushAutosave, hasPending,
  stashDraft, readDraft, clearDraft, _resetAutosaveForTests,
} from "./notes-autosave";

export {
  seedHistory, pushHistory, undoHistory, redoHistory,
  canUndo, canRedo, _resetHistoryForTests,
} from "./notes-history";

export {
  NOTE_COMMANDS, type NoteCommand,
} from "./notes-shortcuts";

export {
  indexNote, removeFromIndex, rebuildIndex, searchNotes,
  _resetSearchIndexForTests, _indexSizeForTests,
} from "./notes-search-index";

export {
  NotesWorkspace, getNotesWorkspace, _resetNotesWorkspaceForTests,
} from "./notes-workspace";
