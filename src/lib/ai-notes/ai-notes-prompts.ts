/**
 * AI Notes — prompt assembler.
 *
 * Deterministic system + user prompt for each action. Prompts are
 * text-only (compatible with `generateNotes` / `generateFlashcards` /
 * `generateQuiz` / `generateMindMap` orchestrator wrappers). Constraints
 * such as length are described in prose so the schema-less orchestrator
 * responses never trip strict-schema validators.
 */

import type { AINoteAction } from "./ai-notes-tools";
import type { AINoteContext } from "./ai-notes-context";

export type AINotePromptBundle = { system: string; prompt: string };

const STYLE_HINT = {
  academic:       "Use precise academic tone with defined terms.",
  conversational: "Use a friendly, teacher-to-student tone.",
  bullet:         "Prefer short bulleted lines over long paragraphs.",
  "exam-prep":    "Optimise for last-minute exam recall.",
} as const;

const DEPTH_HINT = {
  brief:    "Keep it under 150 words.",
  standard: "Aim for a focused explanation, ~300 words.",
  detailed: "Cover the topic thoroughly with examples.",
  deep:     "Include derivations, edge cases, and links to related concepts.",
} as const;

const LANG_HINT = {
  en:    "Respond in clear English.",
  hi:    "Respond in Hindi.",
  mixed: "Respond in Hinglish — English terms with Hindi glue.",
} as const;

function studentBlock(ctx: AINoteContext): string {
  const parts: string[] = [];
  if (ctx.exam) parts.push(`Exam: ${ctx.exam}`);
  if (ctx.subject) parts.push(`Subject: ${ctx.subject}`);
  parts.push(STYLE_HINT[ctx.memory.style]);
  parts.push(DEPTH_HINT[ctx.memory.depth]);
  parts.push(LANG_HINT[ctx.language]);
  return parts.join(" ");
}

function contextBlock(ctx: AINoteContext): string {
  const lines: string[] = [];
  if (ctx.reader?.note) {
    lines.push(`Reading: ${ctx.reader.note.title}`);
    if (ctx.reader.note.chapter) lines.push(`Chapter: ${ctx.reader.note.chapter}`);
  }
  if (ctx.active_note) {
    lines.push(`Active note: "${ctx.active_note.title}"`);
    if (ctx.active_note.body) {
      lines.push(`--- Current body ---\n${ctx.active_note.body.slice(0, 4000)}\n--- End body ---`);
    }
  }
  if (ctx.selection) lines.push(`Selection:\n"""${ctx.selection.slice(0, 2000)}"""`);
  if (ctx.grounding) {
    const g = ctx.grounding;
    if (g.supporting_concepts.length) lines.push(`Concepts: ${g.supporting_concepts.map((c) => c.label).join(", ")}`);
    if (g.related_concepts.length) lines.push(`Related: ${g.related_concepts.map((c) => c.label).join(", ")}`);
    if (g.prerequisites.length) lines.push(`Prerequisites: ${g.prerequisites.map((c) => c.label).join(", ")}`);
    if (g.previous_mistakes.length) lines.push(`Recent mistakes: ${g.previous_mistakes.join("; ")}`);
    const recs = g.recommended_explanations.slice(0, 3).map((r) => `- ${r.title}: ${r.snippet.slice(0, 200)}`);
    if (recs.length) lines.push(`Grounded excerpts:\n${recs.join("\n")}`);
  }
  if (ctx.recent_notes.length) {
    lines.push(`Recent notes:\n${ctx.recent_notes.map((n) => `- ${n.title}`).join("\n")}`);
  }
  return lines.join("\n");
}

function taskFor(action: AINoteAction, extra: string): string {
  switch (action) {
    case "continue":   return "Continue writing the note from where it stops. Match voice and structure.";
    case "rewrite":    return "Rewrite the selection preserving meaning. Improve flow.";
    case "expand":     return "Expand the selection with more explanation, one worked example, and a summary line.";
    case "condense":   return "Condense the selection to the essential ideas.";
    case "simplify":   return "Simplify the selection so a beginner understands. Explain jargon.";
    case "grammar":    return "Fix grammar and punctuation. Preserve meaning and structure.";
    case "clarity":    return "Rewrite for clarity. Split long sentences. Preserve meaning.";
    case "to-bullets":   return "Convert to a clean bulleted list.";
    case "to-table":     return "Convert to a Markdown table with meaningful columns.";
    case "to-timeline":  return "Convert to a chronological timeline in Markdown.";
    case "to-checklist": return "Convert to a Markdown task list.";
    case "to-flashcards":return "Produce 8 flashcards as `Q: ...` / `A: ...` pairs.";
    case "to-quiz":      return "Produce 5 MCQs with 4 options and the correct answer marked.";
    case "to-revision":  return "Produce a one-page revision sheet with headings and bullet points.";
    case "to-mindmap":   return "Produce a nested Markdown outline suitable for a mind map.";
    case "template-chapter-summary":  return "Write a chapter summary: overview, key ideas, formulas, common pitfalls.";
    case "template-topic-summary":    return "Write a topic summary with definition, intuition, examples, exam relevance.";
    case "template-formula-sheet":    return "Produce a formula sheet with formulas, symbols, and when to apply them.";
    case "template-important-facts":  return "List the most important facts with one-line explanations.";
    case "template-definitions":      return "List core definitions with precise wording.";
    case "template-comparison":       return "Produce a comparison Markdown table between the requested items.";
    case "template-pros-cons":        return "Produce a Pros / Cons Markdown table.";
    case "template-mnemonics":        return "Suggest memorable mnemonics for the key ideas.";
    case "template-exam-revision":    return "Produce an exam revision sheet: 10 must-knows + 5 practice prompts.";
    case "template-pyq-analysis":     return "Analyse recent PYQs: pattern, weightage, recurring traps.";
    default: return `Generate a study note. ${extra}`.trim();
  }
}

export function buildAINotePrompt(
  ctx: AINoteContext,
  action: AINoteAction,
  userInstruction: string,
): AINotePromptBundle {
  const system = [
    "You are Raman, an AI study writing partner inside Anusandhan's Notes Workspace.",
    "Return Markdown only. Never invent citations. Use only the provided context.",
    studentBlock(ctx),
  ].join("\n");

  const task = taskFor(action, userInstruction);
  const prompt = [
    contextBlock(ctx),
    `Task: ${task}`,
    userInstruction ? `Student instruction: ${userInstruction}` : "",
  ].filter(Boolean).join("\n\n");

  return { system, prompt };
}
