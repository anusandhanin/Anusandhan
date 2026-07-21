/**
 * RC6/P6 — Per-surface Raman action presets.
 *
 * Every surface (Classroom, Reader, Notes, Flashcards, Quiz, Mind Maps,
 * Infographics, Mocks, Learning Hub, Dashboard) exposes the SAME
 * `<RamanEntry>` menu but with a curated action set. Actions map back
 * to the canonical AI_ACTIONS catalog so behaviour stays identical.
 */
import type { AiActionId } from "./actions";

export type SurfaceKey =
  | "classroom" | "reader" | "notes" | "flashcards" | "quiz"
  | "mindmap" | "infographic" | "mock" | "hub" | "dashboard" | "generic";

export type SurfaceAction = {
  id: AiActionId | string;
  label: string;
  /** Optional custom prompt template. `{anchor}` interpolates selection/chapter/etc. */
  prompt?: string;
};

export const SURFACE_ACTIONS: Record<SurfaceKey, SurfaceAction[]> = {
  classroom: [
    { id: "ask",       label: "Ask about this chapter" },
    { id: "explain",   label: "Explain selected text" },
    { id: "summarize", label: "Summarize chapter" },
    { id: "quiz",      label: "Generate revision questions" },
    { id: "explain",   label: "Explain image", prompt: "Explain this image from {anchor}" },
  ],
  reader: [
    { id: "explain",    label: "Explain highlight" },
    { id: "ask",        label: "Ask about this page" },
    { id: "summarize",  label: "Summarize selection" },
    { id: "simplify",   label: "Simplify paragraph" },
    { id: "translate",  label: "Translate selection" },
    { id: "flashcards", label: "Flashcards from highlight" },
  ],
  notes: [
    { id: "explain",    label: "Improve writing", prompt: "Improve the writing of this note: {anchor}" },
    { id: "explain",    label: "Expand",          prompt: "Expand this note with more detail: {anchor}" },
    { id: "simplify",   label: "Simplify" },
    { id: "flashcards", label: "Convert to flashcards" },
    { id: "quiz",       label: "Generate quiz" },
    { id: "mindmap",    label: "Create mind map" },
    { id: "explain",    label: "Create infographic", prompt: "Create an infographic outline for: {anchor}" },
  ],
  flashcards: [
    { id: "explain", label: "Explain answer" },
    { id: "explain", label: "Give mnemonic",       prompt: "Give a memorable mnemonic for: {anchor}" },
    { id: "explain", label: "Show examples",       prompt: "Show worked examples of: {anchor}" },
    { id: "explain", label: "Related concepts",    prompt: "List related concepts to: {anchor}" },
    { id: "quiz",    label: "Increase difficulty", prompt: "Give me a harder variant of: {anchor}" },
  ],
  quiz: [
    { id: "explain", label: "Ask Raman about this mistake" },
  ],
  mindmap: [
    { id: "explain",   label: "Explain node" },
    { id: "explain",   label: "Expand branch",       prompt: "Expand this branch further: {anchor}" },
    { id: "explain",   label: "Generate examples",   prompt: "Give examples for: {anchor}" },
    { id: "quiz",      label: "Generate questions" },
    { id: "summarize", label: "Collapse into summary" },
  ],
  infographic: [
    { id: "explain", label: "Explain visual" },
    { id: "explain", label: "Expand section", prompt: "Expand this section of the infographic: {anchor}" },
    { id: "notes",   label: "Generate notes" },
    { id: "quiz",    label: "Quiz me" },
  ],
  mock: [
    { id: "ask", label: "Ask Raman about my mistakes",
      prompt: "Review my mock: focus on incorrect questions, weak topics, timing and confidence for {anchor}" },
  ],
  hub: [
    { id: "ask", label: "Continue with Raman" },
  ],
  dashboard: [
    { id: "ask", label: "Continue learning with Raman" },
  ],
  generic: [
    { id: "ask",     label: "Ask Raman" },
    { id: "explain", label: "Explain" },
  ],
};

export function actionsFor(surface: SurfaceKey): SurfaceAction[] {
  return SURFACE_ACTIONS[surface] ?? SURFACE_ACTIONS.generic;
}
