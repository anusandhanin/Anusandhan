/**
 * Reader AI Suggestions.
 *
 * Derives contextual next-step suggestions from ReaderContext + last turn
 * so the Reader can surface a "Related concepts / Prerequisites / Revision"
 * strip without another AI call.
 */

import type { ReaderContext, ReaderConversationTurn } from "./reader-ai-types";

export type ReaderSuggestion = {
  kind: "related" | "prerequisite" | "revise" | "practice" | "flashcards" | "mindmap" | "mission";
  label: string;
  prompt?: string;
};

export function computeReaderSuggestions(
  ctx: ReaderContext,
  lastTurn?: ReaderConversationTurn,
): ReaderSuggestion[] {
  const out: ReaderSuggestion[] = [];
  const focus = ctx.knowledge_graph.concepts[0]?.label ?? ctx.note.topic ?? ctx.note.title;

  for (const w of ctx.mastery.weak_topics.slice(0, 2)) {
    out.push({ kind: "revise", label: `Revise: ${w}`, prompt: `Revise ${w} in 5 bullets` });
  }
  out.push({ kind: "flashcards", label: `Flashcards on ${focus}`, prompt: `Make 5 flashcards on ${focus}` });
  out.push({ kind: "practice", label: `Quiz on ${focus}`, prompt: `Quiz me on ${focus}` });
  out.push({ kind: "mindmap", label: `Mind map for ${focus}`, prompt: `Draw a mind map for ${focus}` });
  if (lastTurn && lastTurn.action !== "ask") {
    out.push({ kind: "related", label: "Ask a follow-up", prompt: "" });
  }
  out.push({ kind: "mission", label: "Add to today's mission" });
  return out.slice(0, 6);
}
