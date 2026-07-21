/**
 * First-Run — 7-day momentum plan.
 *
 * A gentle, opinionated first week. Each day maps to ONE anchor action
 * built on an existing surface. `getDayPlan` is pure and safe on the
 * server — the UI layer composes it with real progress signals from
 * `useFirstRunState`.
 */

import type { FirstSuccessKey } from "./types";

export type MomentumDay = {
  day: number; // 1..7
  title: string;
  description: string;
  ctaLabel: string;
  ctaTo: string;
  /** Optional link to a first-success key for progress reconciliation. */
  successKey?: FirstSuccessKey;
};

export const MOMENTUM_PLAN: readonly MomentumDay[] = [
  {
    day: 1,
    title: "Create your first Notes",
    description: "Turn any topic into a structured, searchable study note.",
    ctaLabel: "Generate a note",
    ctaTo: "/notes",
    successKey: "generate_note",
  },
  {
    day: 2,
    title: "Review your first Flashcards",
    description: "Anusandhan spaces cards so you remember, not just recognise.",
    ctaLabel: "Open flashcards",
    ctaTo: "/flashcards",
    successKey: "create_flashcards",
  },
  {
    day: 3,
    title: "Visualise it as a Mind Map",
    description: "See the shape of what you're learning at a glance.",
    ctaLabel: "Build a mind map",
    ctaTo: "/mind-maps",
  },
  {
    day: 4,
    title: "Ask Raman a doubt",
    description: "Your personal tutor — grounded in your syllabus and notes.",
    ctaLabel: "Open Ask Raman",
    ctaTo: "/ask-raman",
    successKey: "ask_raman",
  },
  {
    day: 5,
    title: "Solve your first Quiz",
    description: "A short checkpoint tells us what you actually know.",
    ctaLabel: "Take a quiz",
    ctaTo: "/quiz",
    successKey: "solve_quiz",
  },
  {
    day: 6,
    title: "Review your Notebook",
    description: "See how concepts, notes and questions connect.",
    ctaLabel: "Open Notebook",
    ctaTo: "/notes/notebook",
  },
  {
    day: 7,
    title: "Reflect on the week",
    description: "Anusandhan summarises what you learnt and what to revisit.",
    ctaLabel: "See reflection",
    ctaTo: "/analytics",
  },
] as const;

export function getDayPlan(dayIndex: number): MomentumDay {
  const clamped = Math.max(0, Math.min(dayIndex, MOMENTUM_PLAN.length - 1));
  return MOMENTUM_PLAN[clamped];
}
