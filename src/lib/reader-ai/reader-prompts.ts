/**
 * Reader AI Prompts.
 *
 * Prompt templates for every ReaderAIAction. The prompt embeds compact
 * context blocks so the orchestrator receives grounded input even though
 * the underlying endpoint is a generic text generator.
 */

import type { ReaderAIAction, ReaderContext, ReaderConversationTurn } from "./reader-ai-types";
import { mentorSystemFragment } from "@/lib/raman-mentor";

const HEAD = "You are Raman, an expert personal teacher inside the student's Reader. " +
  "Answer with grounded, exam-focused precision. Distinguish facts, explanations, and suggestions. " +
  "Never invent citations. Prefer the student's language.";

function renderContext(ctx: ReaderContext): string {
  const lines: string[] = [];
  lines.push(`# Note: ${ctx.note.title}${ctx.note.chapter ? ` (${ctx.note.chapter})` : ""}`);
  if (ctx.note.topic) lines.push(`Topic: ${ctx.note.topic}`);
  if (ctx.student.exam) lines.push(`Exam: ${ctx.student.exam}`);
  if (ctx.student.subject) lines.push(`Subject: ${ctx.student.subject}`);
  lines.push(`Language: ${ctx.student.language}`);
  if (ctx.selection) {
    lines.push(`\n## Current selection\n"""\n${ctx.selection.quote}\n"""`);
    if (ctx.selection.surrounding.length) {
      lines.push(`\nSurrounding paragraphs:\n${ctx.selection.surrounding.slice(0, 3).join("\n---\n")}`);
    }
  }
  if (ctx.mastery.weak_topics.length) lines.push(`\nWeak topics: ${ctx.mastery.weak_topics.join(", ")}`);
  if (ctx.mastery.strong_topics.length) lines.push(`Strong topics: ${ctx.mastery.strong_topics.join(", ")}`);
  if (ctx.mastery.recent_mistakes.length) lines.push(`Recent misconceptions: ${ctx.mastery.recent_mistakes.join("; ")}`);
  if (ctx.knowledge_graph.concepts.length) {
    lines.push(`Concepts on this page: ${ctx.knowledge_graph.concepts.map((c) => c.label).join(", ")}`);
  }
  return lines.join("\n");
}

function renderHistory(history: ReaderConversationTurn[]): string {
  if (!history.length) return "";
  const recent = history.slice(-6);
  return "\n## Conversation so far\n" + recent
    .map((t) => `${t.role.toUpperCase()} (${t.action}): ${t.text}`)
    .join("\n");
}

const ACTION_INSTRUCTIONS: Record<ReaderAIAction, string> = {
  explain: "Explain the selection clearly with exam-focused reasoning. End with 2 quick check questions.",
  simplify: "Rewrite the selection in the simplest possible language a beginner can grasp. Keep it short.",
  expand: "Expand the selection with depth: definitions, edge cases, and why it matters for the exam.",
  summarize: "Summarize the selection in 3-5 crisp bullet points.",
  translate: "Translate the selection into the target language. Preserve technical terms in the source language in parentheses.",
  examples: "Provide 3 varied worked examples grounded in the selection. Number them.",
  analogies: "Give 2 vivid, memorable analogies for the selection. Keep each under 3 sentences.",
  formula: "Extract and explain every formula. Derive step-by-step. Note units and edge cases.",
  diagram: "Describe the diagram or figure referenced. Label parts and explain what each represents.",
  table: "Explain the table row-by-row. Highlight what the student should memorise.",
  flashcards: "Produce 5 flashcards in the format Q: ... / A: ....",
  mcqs: "Produce 5 exam-style MCQs with 4 options each and the correct answer indicated.",
  subjective: "Produce 3 exam-style subjective questions with model answers.",
  revision: "Write revision notes: definitions, formulas, one-line insights, and last-minute tips.",
  mindmap: "Return a mind-map as an indented outline. Root at the top, three levels deep max.",
  socratic: "Do NOT reveal the answer. Ask one guiding question at a time, hint gradually, encourage reasoning.",
  numerical: "Solve step-by-step. Show units, alternative methods, and 2 common mistakes to avoid.",
  ask: "Answer the student's question grounded in the reader context.",
};

export function buildReaderPrompt(
  ctx: ReaderContext,
  action: ReaderAIAction,
  userPrompt: string,
  opts: { socratic?: boolean; targetLanguage?: string } = {},
): { system: string; prompt: string } {
  const parts: string[] = [];
  parts.push(renderContext(ctx));
  parts.push(renderHistory(ctx.history));
  if (opts.socratic) parts.push("\n[Mode: Socratic] " + ACTION_INSTRUCTIONS.socratic);
  parts.push(`\n## Task (${action})\n${ACTION_INSTRUCTIONS[action]}`);
  if (opts.targetLanguage) parts.push(`Target language: ${opts.targetLanguage}`);
  parts.push(`\n## Student request\n${userPrompt}`);
  const mentor = mentorSystemFragment({
    question: userPrompt,
    concept: ctx.note.topic ?? ctx.knowledge_graph.concepts[0]?.label ?? undefined,
    subject: ctx.student.subject ?? undefined,
    chapter: ctx.note.chapter ?? undefined,
  });
  const system = mentor ? `${HEAD}\n\n[Mentor context]\n${mentor}` : HEAD;
  return { system, prompt: parts.join("\n") };
}
