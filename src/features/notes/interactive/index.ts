/**
 * Interactive layer — clicking a concept in a rendered note surfaces a
 * pop-out with related notes, Raman prompts, and jumps to Flashcards /
 * Quiz / PYQs / Infographic / Mind Map for that concept.
 */

import type { IntegrationTarget } from "../integration";

export type InteractiveActionId =
  | "open-raman" | "related-notes" | "open-flashcards" | "start-quiz"
  | "view-pyqs" | "view-infographic" | "view-mind-map";

export interface InteractiveAction {
  id: InteractiveActionId;
  label: string;
  hint: string;
  target?: IntegrationTarget;
}

export const INTERACTIVE_ACTIONS: readonly InteractiveAction[] = [
  { id: "open-raman",       label: "Ask Raman",              hint: "Get a grounded explanation." },
  { id: "related-notes",    label: "Related notes",          hint: "Jump to other notes covering this concept." },
  { id: "open-flashcards",  label: "Open flashcards",        hint: "Practice this concept in Flashcards.", target: "flashcards" },
  { id: "start-quiz",       label: "Start quiz",             hint: "Answer a few questions on this.",       target: "quiz" },
  { id: "view-pyqs",        label: "Previous year questions", hint: "See how this appeared in exams.",       target: "exam-hub" },
  { id: "view-infographic", label: "View infographic",       hint: "Open a visual explainer.",              target: "infographics" },
  { id: "view-mind-map",    label: "View mind map",          hint: "See the concept in context.",           target: "mind-maps" },
] as const;
