/**
 * Workspace Flow Engine — lightweight orchestration layer.
 *
 * Purely additive: never fetches, never stores state. Given the current
 * study stage, returns the recommended handoff to the next tool along
 * with an explanation. All heavy lifting (mastery, retention, etc.)
 * still lives in the Student Learning Intelligence Engine and the
 * Learning Compass. This file only encodes the *ordering* of the
 * canonical reading → notes → flashcards → quiz → PYQ → revision →
 * reflection loop, plus the contextual assistant prompts each stage
 * needs.
 */

import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  Brain,
  ClipboardCheck,
  FileText,
  Layers,
  ListChecks,
  NotebookPen,
  RefreshCw,
  Sparkles,
  Target,
} from "lucide-react";

export type WorkspaceStage =
  | "reading"
  | "notes"
  | "flashcards"
  | "quiz"
  | "pyq"
  | "mock"
  | "revision"
  | "reflection";

export type StageDescriptor = {
  id: WorkspaceStage;
  label: string;
  icon: LucideIcon;
  href: string;
  /** Short verb shown in the handoff pill. */
  cta: string;
};

export const STAGE_META: Record<WorkspaceStage, StageDescriptor> = {
  reading:    { id: "reading",    label: "Reading",    icon: BookOpen,      href: "/classroom",   cta: "Continue reading" },
  notes:      { id: "notes",      label: "Notes",      icon: NotebookPen,   href: "/notes",       cta: "Capture notes" },
  flashcards: { id: "flashcards", label: "Flashcards", icon: Layers,        href: "/flashcards",  cta: "Review flashcards" },
  quiz:       { id: "quiz",       label: "Quiz",       icon: ClipboardCheck,href: "/quizzes",     cta: "Take a quick quiz" },
  pyq:        { id: "pyq",        label: "PYQs",       icon: Target,        href: "/practice",    cta: "Solve related PYQs" },
  mock:       { id: "mock",       label: "Mock",       icon: FileText,      href: "/mock-tests",  cta: "Attempt a mock" },
  revision:   { id: "revision",   label: "Revision",   icon: RefreshCw,     href: "/revision",    cta: "Revise" },
  reflection: { id: "reflection", label: "Reflection", icon: Sparkles,      href: "/dashboard",   cta: "Reflect" },
};

/** Canonical study loop. */
export const FLOW_ORDER: WorkspaceStage[] = [
  "reading", "notes", "flashcards", "quiz", "pyq", "revision", "reflection",
];

export function nextStage(current: WorkspaceStage): StageDescriptor {
  const i = FLOW_ORDER.indexOf(current);
  if (i < 0 || i === FLOW_ORDER.length - 1) return STAGE_META.reflection;
  return STAGE_META[FLOW_ORDER[i + 1]!];
}

export type AssistantPrompt = {
  id: string;
  label: string;
  hint: string;
  icon: LucideIcon;
};

/** Contextual prompts the right assistant panel surfaces per stage. */
export function assistantPromptsFor(stage: WorkspaceStage): AssistantPrompt[] {
  switch (stage) {
    case "reading":
      return [
        { id: "explain",       label: "Explain this concept",     hint: "Get a clearer breakdown", icon: Brain },
        { id: "prereqs",       label: "Show prerequisites",       hint: "What you should know first", icon: ListChecks },
        { id: "misconceptions",label: "Common misconceptions",    hint: "Avoid the usual traps", icon: Sparkles },
      ];
    case "notes":
      return [
        { id: "summarize",     label: "Summarize highlights",     hint: "Turn selections into notes", icon: NotebookPen },
        { id: "structure",     label: "Suggest structure",        hint: "Headings, bullets, links",   icon: ListChecks },
        { id: "link-concepts", label: "Link related concepts",    hint: "Connect to your graph",     icon: Brain },
      ];
    case "flashcards":
      return [
        { id: "generate",      label: "Generate cards from notes",hint: "Auto-create a deck",       icon: Layers },
        { id: "hard-cards",    label: "Focus on hardest cards",   hint: "Prioritize weak recall",   icon: Target },
        { id: "mnemonic",      label: "Give a mnemonic",          hint: "Memory hook",              icon: Sparkles },
      ];
    case "quiz":
      return [
        { id: "confidence",    label: "Confidence check",         hint: "How sure are you?",        icon: Brain },
        { id: "hint",          label: "Give a hint",              hint: "Nudge without spoiling",   icon: Sparkles },
        { id: "mistakes",      label: "Common mistakes",          hint: "What trips students up",   icon: ListChecks },
      ];
    case "pyq":
      return [
        { id: "pattern",       label: "Explain the pattern",      hint: "Why this question style",  icon: Brain },
        { id: "approach",      label: "Suggest an approach",      hint: "Structured method",        icon: Target },
        { id: "related",       label: "Related PYQs",             hint: "More of the same kind",    icon: FileText },
      ];
    case "mock":
      return [
        { id: "errors",        label: "Analyze error patterns",   hint: "Where you lost marks",     icon: ListChecks },
        { id: "improve",       label: "Improvement suggestions",  hint: "Next 3 steps",             icon: Sparkles },
        { id: "chapters",      label: "Related chapters",         hint: "Revise the roots",         icon: BookOpen },
      ];
    case "revision":
      return [
        { id: "due",           label: "Show due concepts",        hint: "Retention below 70%",      icon: RefreshCw },
        { id: "recap",         label: "Quick recap",              hint: "60-second summary",        icon: Sparkles },
        { id: "timer",         label: "Start a 10-min timer",     hint: "Focused burst",            icon: ClipboardCheck },
      ];
    case "reflection":
      return [
        { id: "summary",       label: "Summarize this session",   hint: "Wins + next steps",        icon: Sparkles },
        { id: "weak",          label: "Remaining weak areas",     hint: "What still needs work",    icon: Target },
        { id: "plan",          label: "Plan next session",        hint: "Build the follow-up",      icon: ListChecks },
      ];
  }
}

/** A tiny reflection card — deterministic, no fetches. */
export type SessionReflection = {
  studied: string[];
  improved: string[];
  weakAreas: string[];
  suggestedNext: string;
  xpEarned: number;
  knowledgeDelta: number;
};

export function synthesizeReflection(input: {
  stagesVisited: WorkspaceStage[];
  weakConcepts?: string[];
  masteredConcepts?: string[];
  minutes?: number;
  nextAction?: string;
}): SessionReflection {
  const minutes = Math.max(0, input.minutes ?? 0);
  const xp = Math.round(minutes * 3 + (input.masteredConcepts?.length ?? 0) * 15);
  return {
    studied: input.stagesVisited.map((s) => STAGE_META[s].label),
    improved: (input.masteredConcepts ?? []).slice(0, 3),
    weakAreas: (input.weakConcepts ?? []).slice(0, 3),
    suggestedNext: input.nextAction ?? "Return tomorrow for a spaced-repetition pass.",
    xpEarned: xp,
    knowledgeDelta: (input.masteredConcepts?.length ?? 0) - (input.weakConcepts?.length ?? 0),
  };
}
