/**
 * First-Run — beginner milestone catalog.
 *
 * Milestones are derived (never stored) from existing signals so we don't
 * duplicate the achievements table. Consumers pass a `FirstRunCounts`
 * snapshot; `deriveMilestones` returns which are unlocked.
 */

import type { FirstRunCounts, MilestoneKey } from "./types";

export type MilestoneDef = {
  key: MilestoneKey;
  title: string;
  description: string;
  emoji: string;
};

export const BEGINNER_MILESTONES: readonly MilestoneDef[] = [
  { key: "first_note",       title: "First Note",       description: "You captured your first idea.",      emoji: "📝" },
  { key: "first_flashcards", title: "First Flashcards", description: "You started learning by recall.",    emoji: "🎴" },
  { key: "first_quiz",       title: "First Quiz",       description: "You tested what you know.",          emoji: "🎯" },
  { key: "first_session",    title: "First Study Session", description: "You showed up and focused.",       emoji: "⏱" },
  { key: "first_raman",      title: "First Ask Raman",  description: "You reached out to your tutor.",     emoji: "💬" },
  { key: "first_notebook",   title: "First Notebook",   description: "You organised notes into a subject.", emoji: "📚" },
  { key: "streak_7",         title: "7-Day Streak",     description: "Consistency, not intensity.",         emoji: "🔥" },
] as const;

export function deriveMilestones(
  c: FirstRunCounts,
): Record<MilestoneKey, boolean> {
  return {
    first_note:       c.notes > 0,
    first_flashcards: c.flashcards > 0,
    first_quiz:       c.quizAttempts > 0,
    first_session:    c.sessions > 0,
    first_raman:      c.ramanMessages > 0,
    // A notebook is a folder-view of notes; the first note effectively seeds it.
    first_notebook:   c.notes > 0,
    streak_7:         c.currentStreak >= 7,
  };
}
