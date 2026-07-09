/**
 * AI Notes — canonical action + tool catalog.
 *
 * Every UI entrypoint (menu, slash command, palette) maps to one of these
 * action ids. Tools describe the label + how the result should merge into
 * the editor. No provider logic here — actions are dispatched by
 * `ai-notes-actions.ts`.
 */

export type AINoteAction =
  // Generation from sources
  | "generate-from-selection" | "generate-from-chapter" | "generate-from-pdf"
  | "generate-from-highlights" | "generate-from-annotations" | "generate-from-bookmarks"
  | "generate-from-conversation" | "generate-from-flashcards" | "generate-from-mindmap"
  | "generate-from-mistakes" | "generate-from-weak-topics" | "generate-from-mission"
  | "generate-from-kg-concept"
  // Writing actions
  | "continue" | "rewrite" | "expand" | "condense" | "simplify"
  | "grammar" | "clarity"
  | "to-bullets" | "to-table" | "to-timeline" | "to-checklist"
  | "to-flashcards" | "to-quiz" | "to-revision" | "to-mindmap"
  // Smart templates
  | "template-chapter-summary" | "template-topic-summary" | "template-formula-sheet"
  | "template-important-facts" | "template-definitions" | "template-comparison"
  | "template-pros-cons" | "template-mnemonics" | "template-exam-revision"
  | "template-pyq-analysis";

export type AINoteInsertMode = "replace" | "append" | "prepend" | "new-note";

export type AINoteTool = {
  id: AINoteAction;
  label: string;
  category: "generate" | "rewrite" | "convert" | "template";
  default_insert: AINoteInsertMode;
  description?: string;
};

export const AI_NOTE_TOOLS: AINoteTool[] = [
  { id: "generate-from-selection",    label: "Generate from selection",    category: "generate",  default_insert: "append" },
  { id: "generate-from-chapter",      label: "Generate from chapter",      category: "generate",  default_insert: "new-note" },
  { id: "generate-from-pdf",          label: "Generate from PDF",          category: "generate",  default_insert: "new-note" },
  { id: "generate-from-highlights",   label: "Generate from highlights",   category: "generate",  default_insert: "new-note" },
  { id: "generate-from-annotations",  label: "Generate from annotations",  category: "generate",  default_insert: "new-note" },
  { id: "generate-from-bookmarks",    label: "Generate from bookmarks",    category: "generate",  default_insert: "new-note" },
  { id: "generate-from-conversation", label: "Generate from conversation", category: "generate",  default_insert: "new-note" },
  { id: "generate-from-flashcards",   label: "Generate from flashcards",   category: "generate",  default_insert: "new-note" },
  { id: "generate-from-mindmap",      label: "Generate from mind map",     category: "generate",  default_insert: "new-note" },
  { id: "generate-from-mistakes",     label: "Generate from mistakes",     category: "generate",  default_insert: "new-note" },
  { id: "generate-from-weak-topics",  label: "Generate from weak topics",  category: "generate",  default_insert: "new-note" },
  { id: "generate-from-mission",      label: "Generate from mission",      category: "generate",  default_insert: "new-note" },
  { id: "generate-from-kg-concept",   label: "Generate from concept",      category: "generate",  default_insert: "new-note" },

  { id: "continue",  label: "Continue writing",  category: "rewrite", default_insert: "append" },
  { id: "rewrite",   label: "Rewrite",           category: "rewrite", default_insert: "replace" },
  { id: "expand",    label: "Expand",            category: "rewrite", default_insert: "replace" },
  { id: "condense",  label: "Condense",          category: "rewrite", default_insert: "replace" },
  { id: "simplify",  label: "Simplify",          category: "rewrite", default_insert: "replace" },
  { id: "grammar",   label: "Improve grammar",   category: "rewrite", default_insert: "replace" },
  { id: "clarity",   label: "Improve clarity",   category: "rewrite", default_insert: "replace" },

  { id: "to-bullets",    label: "Convert to bullets",    category: "convert", default_insert: "replace" },
  { id: "to-table",      label: "Convert to table",      category: "convert", default_insert: "replace" },
  { id: "to-timeline",   label: "Convert to timeline",   category: "convert", default_insert: "replace" },
  { id: "to-checklist",  label: "Convert to checklist",  category: "convert", default_insert: "replace" },
  { id: "to-flashcards", label: "Convert to flashcards", category: "convert", default_insert: "new-note" },
  { id: "to-quiz",       label: "Convert to quiz",       category: "convert", default_insert: "new-note" },
  { id: "to-revision",   label: "Convert to revision",   category: "convert", default_insert: "new-note" },
  { id: "to-mindmap",    label: "Convert to mind map",   category: "convert", default_insert: "new-note" },

  { id: "template-chapter-summary",  label: "Template: Chapter summary",   category: "template", default_insert: "new-note" },
  { id: "template-topic-summary",    label: "Template: Topic summary",     category: "template", default_insert: "new-note" },
  { id: "template-formula-sheet",    label: "Template: Formula sheet",     category: "template", default_insert: "new-note" },
  { id: "template-important-facts",  label: "Template: Important facts",   category: "template", default_insert: "new-note" },
  { id: "template-definitions",      label: "Template: Definitions",       category: "template", default_insert: "new-note" },
  { id: "template-comparison",       label: "Template: Comparison table",  category: "template", default_insert: "new-note" },
  { id: "template-pros-cons",        label: "Template: Pros and cons",     category: "template", default_insert: "new-note" },
  { id: "template-mnemonics",        label: "Template: Mnemonic list",     category: "template", default_insert: "new-note" },
  { id: "template-exam-revision",    label: "Template: Exam revision",     category: "template", default_insert: "new-note" },
  { id: "template-pyq-analysis",     label: "Template: PYQ analysis",      category: "template", default_insert: "new-note" },
];

export function getAINoteTool(id: AINoteAction): AINoteTool | undefined {
  return AI_NOTE_TOOLS.find((t) => t.id === id);
}
