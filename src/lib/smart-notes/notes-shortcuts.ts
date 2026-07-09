/**
 * Smart Notes — keyboard shortcuts + command palette entries.
 *
 * Declarative registry; the workspace shell binds these later. Reuses
 * `matchShortcut` from the Study Workspace so behaviour stays consistent.
 */

export type NoteCommand =
  | { kind: "new-note";     keys: string[]; label: string }
  | { kind: "save-note";    keys: string[]; label: string }
  | { kind: "open-palette"; keys: string[]; label: string }
  | { kind: "open-note";    keys: string[]; label: string }
  | { kind: "close-tab";    keys: string[]; label: string }
  | { kind: "insert";       insert: "formula" | "table" | "code" | "quote"; label: string }
  | { kind: "action";       id: "search-notes" | "jump-to-reader" | "generate-ai-note"; label: string };

export const NOTE_COMMANDS: NoteCommand[] = [
  { kind: "new-note",     keys: ["mod+n"],       label: "New note" },
  { kind: "save-note",    keys: ["mod+s"],       label: "Save note" },
  { kind: "open-palette", keys: ["mod+p"],       label: "Notes command palette" },
  { kind: "open-note",    keys: ["mod+shift+o"], label: "Open note…" },
  { kind: "close-tab",    keys: ["mod+w"],       label: "Close tab" },
  { kind: "insert",       insert: "formula",     label: "Insert formula" },
  { kind: "insert",       insert: "table",       label: "Insert table" },
  { kind: "insert",       insert: "code",        label: "Insert code block" },
  { kind: "insert",       insert: "quote",       label: "Insert quote" },
  { kind: "action",       id: "search-notes",       label: "Search notes" },
  { kind: "action",       id: "jump-to-reader",     label: "Jump to Reader" },
  { kind: "action",       id: "generate-ai-note",   label: "Generate AI note (soon)" },
];
