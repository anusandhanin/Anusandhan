/**
 * Raman writing actions for Notes. Each action carries a stable id,
 * label, target scope (selection vs whole note), and the artifact it
 * produces. The UI renders a slash menu / floating toolbar from this
 * catalog and dispatches to the appropriate server function.
 */

export type ActionScope = "selection" | "note" | "block";
export type ArtifactKind =
  | "text" | "mcq" | "flashcards" | "infographic"
  | "mind-map" | "quiz" | "analysis";

export interface RamanAction {
  id: string;
  label: string;
  scope: ActionScope;
  produces: ArtifactKind;
  description: string;
  premium?: boolean;
}

export const ACTIONS: readonly RamanAction[] = [
  { id: "explain",     label: "Explain",             scope: "selection", produces: "text",        description: "Explain the highlighted concept in plain language." },
  { id: "simplify",    label: "Simplify",            scope: "selection", produces: "text",        description: "Rewrite in simpler words without losing meaning." },
  { id: "expand",      label: "Expand",              scope: "selection", produces: "text",        description: "Add depth, examples, and context." },
  { id: "summarize",   label: "Summarize",           scope: "note",      produces: "text",        description: "Compress the whole note into a revision-ready summary." },
  { id: "rewrite",     label: "Rewrite",             scope: "selection", produces: "text",        description: "Rephrase for clarity and flow." },
  { id: "examples",    label: "Generate Examples",   scope: "selection", produces: "text",        description: "Add worked or exam-oriented examples." },
  { id: "mcqs",        label: "Generate MCQs",       scope: "note",      produces: "mcq",         description: "Turn the note into multiple-choice questions." },
  { id: "flashcards",  label: "Generate Flashcards", scope: "note",      produces: "flashcards",  description: "Create SM-2-scheduled flashcards from key concepts." },
  { id: "infographic", label: "Generate Infographic",scope: "note",      produces: "infographic", description: "Send to Infographics Studio as a starter artifact." },
  { id: "mind-map",    label: "Generate Mind Map",   scope: "note",      produces: "mind-map",    description: "Send to Mind Maps for a visual outline." },
  { id: "quiz",        label: "Generate Quiz",       scope: "note",      produces: "quiz",        description: "Adaptive quiz for immediate practice." },
  { id: "weak-areas",  label: "Find Weak Areas",     scope: "note",      produces: "analysis",    description: "Identify concepts you haven't mastered yet." },
  { id: "improve",     label: "Improve Notes",       scope: "note",      produces: "text",        description: "Fix structure, add missing sections, tighten wording." },
] as const;

export function actionById(id: string): RamanAction | undefined {
  return ACTIONS.find((a) => a.id === id);
}
