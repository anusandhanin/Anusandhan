/**
 * RC4 — Universal AI action catalog.
 *
 * A single, canonical list of the AI actions the student can trigger
 * from *any* workspace. The action bar and command palette both read
 * from this list so behavior, icons, and shortcuts stay identical
 * everywhere.
 */

import type { LucideIcon } from "lucide-react";
import {
  Sparkles, Lightbulb, Wand2, NotebookPen, Layers, ListChecks,
  Network, FileText, Languages, MoreHorizontal,
} from "lucide-react";
import { appendTurn } from "./conversation-memory";
import { getContext, type UniversalContext } from "./context-bus";
import { getPrivacyFlags } from "./privacy";

export type AiActionId =
  | "ask" | "explain" | "simplify" | "notes" | "flashcards"
  | "quiz" | "mindmap" | "summarize" | "translate" | "more";

export type AiAction = {
  id: AiActionId;
  label: string;
  icon: LucideIcon;
  shortcut?: string;
  description: string;
};

export const AI_ACTIONS: AiAction[] = [
  { id: "ask",        label: "Ask Raman",  icon: Sparkles,       shortcut: "?", description: "Ask anything about what you're studying now." },
  { id: "explain",    label: "Explain",    icon: Lightbulb,      shortcut: "E", description: "Explain the current concept in depth." },
  { id: "simplify",   label: "Simplify",   icon: Wand2,          shortcut: "S", description: "Rephrase in simpler language." },
  { id: "notes",      label: "Notes",      icon: NotebookPen,    shortcut: "N", description: "Generate structured notes." },
  { id: "flashcards", label: "Flashcards", icon: Layers,         shortcut: "F", description: "Turn this into flashcards." },
  { id: "quiz",       label: "Quiz",       icon: ListChecks,     shortcut: "Q", description: "Practice with a short quiz." },
  { id: "mindmap",    label: "Mind Map",   icon: Network,        description: "Visualise the concept structure." },
  { id: "summarize",  label: "Summarize",  icon: FileText,       description: "Short summary of the current page." },
  { id: "translate",  label: "Translate",  icon: Languages,      description: "Translate to another language." },
  { id: "more",       label: "More",       icon: MoreHorizontal, description: "See every AI capability." },
];

export type AiActionRequest = {
  action: AiActionId;
  input?: string;
  context?: Partial<UniversalContext>;
};

/**
 * Records the user's intent into the unified conversation timeline.
 * Actual AI execution stays in the workspace-specific pipelines already
 * wired up in RC1–RC3; this bridge simply guarantees a single memory.
 */
export function runAiAction(req: AiActionRequest) {
  const ctx = { ...getContext(), ...(req.context ?? {}) };
  const privacy = getPrivacyFlags();
  return appendTurn({
    role: "user",
    surface: ctx.surface,
    content: req.input ?? actionPrompt(req.action, ctx),
    context: privacy.crossWorkspaceMemory ? ctx : { surface: ctx.surface },
  });
}

function actionPrompt(action: AiActionId, ctx: UniversalContext): string {
  const anchor = ctx.selection || ctx.concept?.title || ctx.chapter?.title || ctx.document?.title || ctx.subject || "this";
  switch (action) {
    case "ask":        return `Ask Raman about ${anchor}`;
    case "explain":    return `Explain ${anchor}`;
    case "simplify":   return `Simplify ${anchor}`;
    case "notes":      return `Generate notes for ${anchor}`;
    case "flashcards": return `Create flashcards from ${anchor}`;
    case "quiz":       return `Quiz me on ${anchor}`;
    case "mindmap":    return `Draw a mind map for ${anchor}`;
    case "summarize":  return `Summarize ${anchor}`;
    case "translate":  return `Translate ${anchor}`;
    case "more":       return `Show more AI actions for ${anchor}`;
  }
}
