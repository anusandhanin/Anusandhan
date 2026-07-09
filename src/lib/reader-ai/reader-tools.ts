/**
 * Reader AI Tools (registry).
 *
 * The tools are intentionally passive descriptors — each names an action,
 * the orchestrator endpoint kind it maps to, and a short description.
 * Consumers (UI toolbars, keyboard shortcuts, agents) read from here so
 * new tools plug in without touching call sites.
 */

import type { ReaderAIAction } from "./reader-ai-types";

export type ReaderTool = {
  action: ReaderAIAction;
  label: string;
  shortcut?: string;
  needs_selection: boolean;
  kind: "text" | "flashcards" | "quiz" | "mindmap";
};

export const READER_TOOLS: ReaderTool[] = [
  { action: "explain",    label: "Explain",         shortcut: "E", needs_selection: true,  kind: "text" },
  { action: "simplify",   label: "Simplify",        shortcut: "S", needs_selection: true,  kind: "text" },
  { action: "expand",     label: "Expand",          needs_selection: true,  kind: "text" },
  { action: "summarize",  label: "Summarize",       needs_selection: true,  kind: "text" },
  { action: "translate",  label: "Translate",       needs_selection: true,  kind: "text" },
  { action: "examples",   label: "Examples",        needs_selection: true,  kind: "text" },
  { action: "analogies",  label: "Analogies",       needs_selection: true,  kind: "text" },
  { action: "formula",    label: "Explain formula", needs_selection: true,  kind: "text" },
  { action: "diagram",    label: "Explain diagram", needs_selection: false, kind: "text" },
  { action: "table",      label: "Explain table",   needs_selection: false, kind: "text" },
  { action: "flashcards", label: "Flashcards",      shortcut: "F", needs_selection: true,  kind: "flashcards" },
  { action: "mcqs",       label: "MCQs",            shortcut: "Q", needs_selection: true,  kind: "quiz" },
  { action: "subjective", label: "Subjective Qs",   needs_selection: true,  kind: "quiz" },
  { action: "revision",   label: "Revision notes",  needs_selection: false, kind: "text" },
  { action: "mindmap",    label: "Mind map",        needs_selection: false, kind: "mindmap" },
  { action: "socratic",   label: "Guide me",        needs_selection: true,  kind: "text" },
  { action: "numerical",  label: "Solve step-by-step", needs_selection: true, kind: "text" },
  { action: "ask",        label: "Ask Raman",       shortcut: "/", needs_selection: false, kind: "text" },
];

export function getReaderTool(action: ReaderAIAction): ReaderTool | undefined {
  return READER_TOOLS.find((t) => t.action === action);
}
