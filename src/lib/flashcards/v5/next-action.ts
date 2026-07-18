/**
 * Flashcards V5 — intelligent session ending.
 *
 * After a session, offer EXACTLY ONE next action. The choice depends
 * on how the student did:
 *
 *   many weak cards remain     → Revise Weak Topics
 *   strong performance, dueTomorrow > 0 → Continue Learning
 *   session started from a quiz mistake → Return to Quiz Review
 *   started from Raman           → Continue the Raman conversation
 *   perfect session on one concept → Open Concept
 *   nothing else fits             → Practice Questions
 *
 * Pure. Consumers pass in session stats + continuity origin; the module
 * returns the single recommended action.
 */

import type { ContinuityOrigin } from "./continuity";

export type NextActionKind =
  | "continue_learning"
  | "practice_questions"
  | "open_concept"
  | "revise_weak"
  | "ask_raman"
  | "return_origin";

export interface NextAction {
  kind: NextActionKind;
  label: string;
  helper: string;
  /** Router target when the primitive is clicked. */
  to: string;
  /** Route params, if any. */
  params?: Record<string, string>;
}

export interface SessionStats {
  totalRated: number;
  again: number;
  hard: number;
  good: number;
  easy: number;
  /** Cards still weak or fading after this session. */
  weakRemaining: number;
  /** Cards due tomorrow. */
  dueTomorrow: number;
  /** If the session focused on a single concept, its id. */
  singleConceptId?: string | null;
}

export function chooseNextAction(
  stats: SessionStats,
  origin: ContinuityOrigin | null,
): NextAction {
  // Highest priority: honour where the student came from.
  if (origin && origin.kind !== "flashcards") {
    return {
      kind: "return_origin",
      label: originLabel(origin),
      helper: originHelper(origin),
      to: origin.returnTo,
      params: origin.params,
    };
  }

  // Struggled — many failures.
  if (stats.weakRemaining >= 3 || stats.again >= Math.max(3, Math.ceil(stats.totalRated / 3))) {
    return {
      kind: "revise_weak",
      label: "Revise weak topics",
      helper: `${stats.weakRemaining} still need work`,
      to: "/flashcards",
      params: { mode: "weak" },
    };
  }

  // Perfect run on one concept — deepen it.
  if (
    stats.singleConceptId &&
    stats.again === 0 &&
    stats.hard === 0 &&
    stats.totalRated >= 5
  ) {
    return {
      kind: "open_concept",
      label: "Open concept",
      helper: "You've truly learned this",
      to: "/concepts/$conceptId",
      params: { conceptId: stats.singleConceptId },
    };
  }

  // Solid session with more due tomorrow — keep the streak alive.
  if (stats.dueTomorrow > 0 && stats.again <= 1) {
    return {
      kind: "continue_learning",
      label: "Continue learning",
      helper: `${stats.dueTomorrow} scheduled for tomorrow`,
      to: "/flashcards",
    };
  }

  // Default — apply what you remembered.
  return {
    kind: "practice_questions",
    label: "Practice questions",
    helper: "Test what you just reviewed",
    to: "/exams/practice",
  };
}

function originLabel(o: ContinuityOrigin): string {
  switch (o.kind) {
    case "classroom":  return "Return to Classroom";
    case "concept":    return "Return to concept";
    case "quiz":       return "Back to quiz review";
    case "raman":      return "Continue with Raman";
    case "mock":       return "Return to mock analytics";
    default:           return "Continue";
  }
}

function originHelper(o: ContinuityOrigin): string {
  switch (o.kind) {
    case "classroom":  return "Pick up where you left off";
    case "concept":    return "You just reviewed cards from it";
    case "quiz":       return "See the mistakes you just practised";
    case "raman":      return "Share what you just remembered";
    case "mock":       return "Return to your mock breakdown";
    default:           return "";
  }
}
