/**
 * Experience Actions — declarative UI actions Raman can surface after
 * a response is presented (deep links, panel invocations, etc). Kept
 * platform-agnostic so classroom, home, and exam-hub can consume them.
 */

import type { CapabilityId } from "./experience-capabilities";
import type { StudentIntent } from "./experience-router";

export type ExperienceActionKind =
  | "open-panel" | "start-session" | "open-note" | "open-reader"
  | "open-mock"  | "open-flashcards" | "open-revision" | "open-practice"
  | "open-plan"  | "ask-followup"    | "take-break";

export type ExperienceAction = {
  kind: ExperienceActionKind;
  label: string;
  capability?: CapabilityId;
  params?: Record<string, unknown>;
  priority: number; // 0..1
};

const ACTION_TEMPLATES: Partial<Record<StudentIntent, ExperienceAction[]>> = {
  "explain-concept": [
    { kind: "open-note",       label: "Save as note",       capability: "notes",        priority: 0.7 },
    { kind: "open-flashcards", label: "Turn into cards",    capability: "flashcards",   priority: 0.6 },
    { kind: "open-practice",   label: "Practice this",      capability: "practice",     priority: 0.55 },
  ],
  "generate-notes": [
    { kind: "open-note",       label: "Open in Notes",      capability: "notes",        priority: 0.8 },
    { kind: "open-flashcards", label: "Generate cards",     capability: "flashcards",   priority: 0.5 },
  ],
  "summarize-chapter": [
    { kind: "open-note",       label: "Save summary",       capability: "notes",        priority: 0.7 },
    { kind: "open-reader",     label: "Back to reader",     priority: 0.5 },
  ],
  "create-flashcards": [
    { kind: "open-flashcards", label: "Review now",         capability: "flashcards",   priority: 0.85 },
  ],
  "build-mock": [
    { kind: "open-mock",       label: "Attempt mock",       capability: "mock-architect", priority: 0.9 },
  ],
  "generate-quiz": [
    { kind: "open-practice",   label: "Start quiz",         capability: "practice",     priority: 0.9 },
  ],
  "plan-revision": [
    { kind: "open-revision",   label: "Start revision",     capability: "revision",     priority: 0.9 },
    { kind: "open-flashcards", label: "Review due cards",   capability: "flashcards",   priority: 0.6 },
  ],
  "check-readiness": [
    { kind: "open-plan",       label: "Adjust plan",        capability: "daily-mission",priority: 0.7 },
  ],
  "find-weakness": [
    { kind: "open-practice",   label: "Practice weak topics", capability: "practice",   priority: 0.85 },
    { kind: "open-revision",   label: "Revise these",       capability: "revision",     priority: 0.7 },
  ],
  "create-study-plan": [
    { kind: "start-session",   label: "Start today's session", capability: "study-session", priority: 0.9 },
    { kind: "open-plan",       label: "Open Daily Mission", capability: "daily-mission",priority: 0.8 },
  ],
  "next-best-action": [
    { kind: "start-session",   label: "Start now",          capability: "study-session", priority: 0.85 },
    { kind: "take-break",      label: "Take a break",       priority: 0.4 },
  ],
  "recommend-resources": [
    { kind: "open-panel",      label: "Open resources",     priority: 0.7 },
  ],
  "answer-doubt": [
    { kind: "ask-followup",    label: "Ask a follow-up",    priority: 0.6 },
  ],
};

export function actionsForIntent(intent: StudentIntent): ExperienceAction[] {
  const base = ACTION_TEMPLATES[intent] ?? [
    { kind: "ask-followup", label: "Ask a follow-up", priority: 0.5 },
  ];
  return base.slice().sort((a, b) => b.priority - a.priority);
}
