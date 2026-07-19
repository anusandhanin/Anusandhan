/**
 * Shared contracts for Notes Studio V3.
 */

export type NoteId = string & { readonly __brand: "NoteId" };

export type NoteType =
  | "lecture" | "revision" | "cornell" | "cheat-sheet" | "formula-sheet"
  | "research" | "question-bank" | "daily-journal" | "class" | "lab"
  | "case-study" | "one-page" | "meeting" | "project";

export type BlockKind =
  | "heading" | "paragraph" | "table" | "callout" | "code" | "math"
  | "image" | "pdf" | "audio" | "video" | "sketch" | "flowchart"
  | "mermaid" | "drawing" | "link" | "bookmark" | "checklist"
  | "list" | "columns" | "quote" | "embed";

export interface Block {
  id: string;
  kind: BlockKind;
  text?: string;
  attrs?: Record<string, unknown>;
  children?: Block[];
}

export interface NoteMeta {
  id: NoteId;
  title: string;
  type: NoteType;
  subject?: string;
  exam?: string;
  tags: string[];
  pinned: boolean;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Note {
  meta: NoteMeta;
  blocks: Block[];
}

export type StudyMode =
  | "writing" | "reading" | "focus" | "revision"
  | "presentation" | "print" | "distraction-free";
