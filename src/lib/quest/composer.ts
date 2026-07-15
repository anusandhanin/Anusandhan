/**
 * Raman Quest — Adaptive Challenge Composer.
 *
 * Translates a student-selected quest mode into concrete generator inputs.
 * Pure — feeds `generateQuest` server fn arguments. Backward compatible;
 * modes are additive and default to "focused".
 */
import type { QuestDifficulty } from "./types";

export type QuestMode =
  | "quick-sprint"
  | "focused"
  | "master"
  | "weak-only"
  | "exam-survival"
  | "pyq-recovery"
  | "formula-drill"
  | "diagram-drill"
  | "vocabulary"
  | "timeline"
  | "mixed-revision";

export type ComposerRecipe = {
  mode: QuestMode;
  label: string;
  blurb: string;
  minutes: number;
  roomCount: number;
  difficulty: QuestDifficulty;
  focusHint: string;
};

export const QUEST_MODES: ComposerRecipe[] = [
  { mode: "quick-sprint",   label: "Quick Sprint",       blurb: "5-minute warm-up", minutes: 5,  roomCount: 3, difficulty: "gentle",   focusHint: "short items, momentum-first" },
  { mode: "focused",        label: "Focused Mission",    blurb: "15-minute session", minutes: 15, roomCount: 5, difficulty: "balanced", focusHint: "balanced mix" },
  { mode: "master",         label: "Master Challenge",   blurb: "30-minute deep dive", minutes: 30, roomCount: 8, difficulty: "intense", focusHint: "subtle distractors, application-heavy" },
  { mode: "weak-only",      label: "Weak Concepts Only", blurb: "Target what tripped you up", minutes: 12, roomCount: 4, difficulty: "balanced", focusHint: "prioritize weak conceptKeys" },
  { mode: "exam-survival",  label: "Exam Survival",      blurb: "High-yield exam prep", minutes: 20, roomCount: 6, difficulty: "intense", focusHint: "exam-flavored MCQs and applications" },
  { mode: "pyq-recovery",   label: "PYQ Recovery",       blurb: "Rework past-year misses", minutes: 15, roomCount: 5, difficulty: "balanced", focusHint: "PYQ-style prompts" },
  { mode: "formula-drill",  label: "Formula Drill",      blurb: "Sharpen key formulas", minutes: 10, roomCount: 4, difficulty: "balanced", focusHint: "formula recall + application" },
  { mode: "diagram-drill",  label: "Diagram Drill",      blurb: "Label and reason with diagrams", minutes: 12, roomCount: 4, difficulty: "balanced", focusHint: "diagram identification" },
  { mode: "vocabulary",     label: "Vocabulary Builder", blurb: "Definitions and usage", minutes: 8,  roomCount: 4, difficulty: "gentle",   focusHint: "term-definition matching" },
  { mode: "timeline",       label: "Timeline Focus",     blurb: "Sequence events cleanly", minutes: 10, roomCount: 4, difficulty: "balanced", focusHint: "timeline-builder rooms" },
  { mode: "mixed-revision", label: "Mixed Revision",     blurb: "Interleave everything", minutes: 20, roomCount: 6, difficulty: "balanced", focusHint: "interleaved concepts" },
];

export function recipeFor(mode: QuestMode): ComposerRecipe {
  return QUEST_MODES.find((m) => m.mode === mode) ?? QUEST_MODES[1];
}
