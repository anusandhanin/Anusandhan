/**
 * Raman context for an infographic — every action treats the infographic
 * as grounding. The action registry is deterministic; the actual model
 * call is performed by the caller using this context.
 */

import type { InfographicArtifact } from "../learning/artifact";

export type RamanAction =
  | "explain" | "teach" | "quiz" | "create-flashcards" | "generate-notes"
  | "generate-mcqs" | "find-weak-areas" | "find-pyqs" | "show-related"
  | "create-revision-plan" | "open-workspace" | "continue";

export interface RamanContext {
  artifactId: string;
  title: string;
  subject?: string;
  chapter?: string;
  exam?: string;
  concepts: string[];
  topics: string[];
  language?: string;
  visualType: string;
  linkedResourceCount: number;
  masteryScore: number;
}

export function buildRamanContext(a: InfographicArtifact): RamanContext {
  return {
    artifactId: a.id,
    title: a.title,
    subject: a.subject,
    chapter: a.chapter,
    exam: a.exam,
    concepts: a.concepts,
    topics: a.topics,
    language: a.language,
    visualType: a.visualType,
    linkedResourceCount: a.linkedResources.length,
    masteryScore: a.mastery.score,
  };
}

export interface RamanActionDescriptor {
  id: RamanAction;
  label: string;
  hint: string;
  /** When true, action can operate on a selected block only. */
  supportsSelection?: boolean;
  /** Suggested prompt template (server can override). */
  prompt: (ctx: RamanContext) => string;
}

const base = (ctx: RamanContext) =>
  `Infographic: "${ctx.title}" (${ctx.visualType}). Subject: ${ctx.subject ?? "-"}, ` +
  `Chapter: ${ctx.chapter ?? "-"}, Exam: ${ctx.exam ?? "-"}. ` +
  `Key concepts: ${ctx.concepts.slice(0, 8).join(", ") || "-"}. Language: ${ctx.language ?? "en"}.`;

export const RAMAN_ACTIONS: RamanActionDescriptor[] = [
  { id: "explain", label: "Explain This", hint: "Plain-language explanation grounded in this infographic.",
    prompt: (c) => `${base(c)}\n\nExplain in simple language for a ${c.exam ?? "competitive"} aspirant.` },
  { id: "teach", label: "Teach Me", hint: "Step-by-step lesson.",
    prompt: (c) => `${base(c)}\n\nTeach this topic step by step with checkpoints.` },
  { id: "quiz", label: "Quiz Me", hint: "5 quick questions from this infographic.",
    prompt: (c) => `${base(c)}\n\nAsk me 5 progressively harder questions and grade my answers.` },
  { id: "create-flashcards", label: "Create Flashcards", hint: "Generate an SM-2 ready deck.",
    prompt: (c) => `${base(c)}\n\nProduce a JSON list of flashcards (front, back, concept).` },
  { id: "generate-notes", label: "Generate Notes", hint: "Structured revision notes.",
    prompt: (c) => `${base(c)}\n\nWrite structured markdown notes with headings and bullets.` },
  { id: "generate-mcqs", label: "Generate MCQs", hint: "Exam-style MCQs with answers.",
    prompt: (c) => `${base(c)}\n\nGenerate 10 MCQs with 4 options each and answer keys.` },
  { id: "find-weak-areas", label: "Find Weak Areas", hint: "What I am likely to forget.",
    prompt: (c) => `${base(c)}\n\nList concepts I am likely to forget and why.` },
  { id: "find-pyqs", label: "Find PYQs", hint: "Previous year questions on this topic.",
    prompt: (c) => `${base(c)}\n\nList recent PYQs on these concepts with year and paper.` },
  { id: "show-related", label: "Show Related Topics", hint: "Adjacent concepts to learn next.",
    prompt: (c) => `${base(c)}\n\nSuggest 5 adjacent topics to study next and why.` },
  { id: "create-revision-plan", label: "Create Revision Plan", hint: "3-touch spaced-repetition plan.",
    prompt: (c) => `${base(c)}\n\nDraft a spaced revision plan (day+1, +3, +7, +14).` },
  { id: "open-workspace", label: "Open Study Workspace", hint: "Notes + flashcards + quiz side-by-side.",
    prompt: (c) => `${base(c)}\n\nOpen a workspace centred on this infographic.` },
  { id: "continue", label: "Continue Learning", hint: "Resume where you left off.",
    prompt: (c) => `${base(c)}\n\nContinue from my last activity on this infographic.` },
];
