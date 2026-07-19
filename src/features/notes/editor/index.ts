/**
 * Rich editor block registry. The runtime editor (Tiptap/Prosemirror or
 * a custom renderer) consumes this catalog; UI ships in later work.
 */

import type { BlockKind } from "../types";

export interface BlockSpec {
  kind: BlockKind;
  label: string;
  slashCommand: string;
  supportsChildren: boolean;
  hotkey?: string;
}

export const BLOCK_CATALOG: Record<BlockKind, BlockSpec> = {
  heading:   { kind: "heading",   label: "Heading",   slashCommand: "/h", supportsChildren: false, hotkey: "mod+alt+1" },
  paragraph: { kind: "paragraph", label: "Text",      slashCommand: "/p", supportsChildren: false },
  table:     { kind: "table",     label: "Table",     slashCommand: "/table", supportsChildren: true },
  callout:   { kind: "callout",   label: "Callout",   slashCommand: "/note", supportsChildren: true },
  code:      { kind: "code",      label: "Code",      slashCommand: "/code", supportsChildren: false, hotkey: "mod+alt+c" },
  math:      { kind: "math",      label: "Math",      slashCommand: "/math", supportsChildren: false, hotkey: "mod+alt+m" },
  image:     { kind: "image",     label: "Image",     slashCommand: "/img", supportsChildren: false },
  pdf:       { kind: "pdf",       label: "PDF",       slashCommand: "/pdf", supportsChildren: false },
  audio:     { kind: "audio",     label: "Audio",     slashCommand: "/audio", supportsChildren: false },
  video:     { kind: "video",     label: "Video",     slashCommand: "/video", supportsChildren: false },
  sketch:    { kind: "sketch",    label: "Sketch",    slashCommand: "/sketch", supportsChildren: false },
  flowchart: { kind: "flowchart", label: "Flowchart", slashCommand: "/flow", supportsChildren: false },
  mermaid:   { kind: "mermaid",   label: "Mermaid",   slashCommand: "/mermaid", supportsChildren: false },
  drawing:   { kind: "drawing",   label: "Drawing",   slashCommand: "/draw", supportsChildren: false },
  link:      { kind: "link",      label: "Link",      slashCommand: "/link", supportsChildren: false, hotkey: "mod+k" },
  bookmark:  { kind: "bookmark",  label: "Bookmark",  slashCommand: "/bookmark", supportsChildren: false },
  checklist: { kind: "checklist", label: "Checklist", slashCommand: "/todo", supportsChildren: true },
  list:      { kind: "list",      label: "List",      slashCommand: "/list", supportsChildren: true },
  columns:   { kind: "columns",   label: "Columns",   slashCommand: "/cols", supportsChildren: true },
  quote:     { kind: "quote",     label: "Quote",     slashCommand: "/quote", supportsChildren: false },
  embed:     { kind: "embed",     label: "Embed",     slashCommand: "/embed", supportsChildren: false },
};

export function slashLookup(query: string): BlockSpec[] {
  const q = query.replace(/^\//, "").toLowerCase();
  if (!q) return Object.values(BLOCK_CATALOG);
  return Object.values(BLOCK_CATALOG).filter(
    (b) => b.label.toLowerCase().includes(q) || b.slashCommand.slice(1).includes(q),
  );
}
