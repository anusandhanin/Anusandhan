/**
 * Raman sidebar — persistent, grounded assistant. Consumers subscribe
 * to `context` so every prompt carries the current note, selection,
 * and surrounding blocks.
 */

import type { Block, NoteId } from "../types";

export type PromptKind =
  | "ask" | "explain" | "quiz" | "improve"
  | "expand" | "compare" | "teach";

export interface Grounding {
  noteId: NoteId;
  noteTitle: string;
  subject?: string;
  exam?: string;
  selectionText?: string;
  nearbyBlocks: Block[];
}

export interface Prompt {
  kind: PromptKind;
  label: string;
  hint: string;
  system: string;
}

export const PROMPTS: readonly Prompt[] = [
  { kind: "ask",     label: "Ask",     hint: "Ask anything grounded in this note.", system: "Answer using only this note; cite the closest block when possible." },
  { kind: "explain", label: "Explain", hint: "Explain the selection or the whole note.", system: "Explain clearly at the student's level. Use short paragraphs." },
  { kind: "quiz",    label: "Quiz",    hint: "Quiz the student on this note.", system: "Generate 5 questions of varied difficulty grounded in this note." },
  { kind: "improve", label: "Improve", hint: "Improve structure and clarity.", system: "Suggest concrete edits without changing meaning." },
  { kind: "expand",  label: "Expand",  hint: "Add depth, examples, and context.", system: "Expand while preserving the student's tone and formatting." },
  { kind: "compare", label: "Compare", hint: "Compare with a related concept.", system: "Draw a compact comparison table grounded in this note." },
  { kind: "teach",   label: "Teach",   hint: "Walk through it as a mentor would.", system: "Teach step-by-step; check for understanding at each step." },
] as const;

export function buildSystemPrompt(prompt: Prompt, g: Grounding): string {
  return [
    `You are Raman, a study companion.`,
    prompt.system,
    `Current note: "${g.noteTitle}" (id: ${g.noteId}).`,
    g.subject ? `Subject: ${g.subject}.` : null,
    g.exam ? `Exam context: ${g.exam}.` : null,
    g.selectionText ? `Student selection: """${g.selectionText}"""` : null,
    `Never invent facts. If unsure, say so and suggest what to look up.`,
  ].filter(Boolean).join("\n");
}
