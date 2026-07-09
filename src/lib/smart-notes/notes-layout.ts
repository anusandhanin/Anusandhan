/**
 * Smart Notes — layout model.
 *
 * Notes-panel-local layout (split view, editor mode, preview toggle).
 * The overall dock lives in Study Workspace; this is what happens
 * inside the Notes panel itself.
 */

export type NotesSplit = "single" | "vertical" | "horizontal";
export type EditorMode = "edit" | "preview" | "split";

export type NotesLayout = {
  split: NotesSplit;
  mode: EditorMode;
  left_ratio: number;   // 0-1
  show_tabs: boolean;
  show_toolbar: boolean;
  show_outline: boolean;
};

export function defaultNotesLayout(): NotesLayout {
  return {
    split: "single",
    mode: "edit",
    left_ratio: 0.5,
    show_tabs: true,
    show_toolbar: true,
    show_outline: false,
  };
}

export function setSplit(layout: NotesLayout, split: NotesSplit): NotesLayout { return { ...layout, split }; }
export function setMode(layout: NotesLayout, mode: EditorMode): NotesLayout { return { ...layout, mode }; }
export function setLeftRatio(layout: NotesLayout, ratio: number): NotesLayout {
  return { ...layout, left_ratio: Math.max(0.1, Math.min(0.9, ratio)) };
}
