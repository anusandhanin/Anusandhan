/**
 * Session Profiles — policy presets per learning surface.
 *
 * A profile only changes POLICY; it never duplicates UI. SessionShell
 * and the Session Controller consume these to shape adaptive behavior,
 * coach interruptions, hints, confidence prompts, and completion.
 */
import type { SessionGoal, Difficulty } from "./types";

export type SessionProfileName = "adaptive" | "reader" | "flashcards" | "quiz" | "revision" | "exam";

export interface SessionProfile {
  name: SessionProfileName;
  defaultGoal: SessionGoal;
  startDifficulty: Difficulty;
  adaptive: boolean;
  allowHints: boolean;
  showCoach: boolean;
  askConfidence: boolean;
  showInteractiveExplanations: boolean;
  focusMode: boolean;
  reviewAfterEach: boolean;
  reviewOnlyOnCompletion: boolean;
  minCoachIntervalMs: number;
}

const PROFILES: Record<SessionProfileName, SessionProfile> = {
  adaptive: {
    name: "adaptive", defaultGoal: "practice", startDifficulty: "medium",
    adaptive: true, allowHints: true, showCoach: true, askConfidence: true,
    showInteractiveExplanations: true, focusMode: true,
    reviewAfterEach: true, reviewOnlyOnCompletion: false, minCoachIntervalMs: 45_000,
  },
  reader: {
    name: "reader", defaultGoal: "learn", startDifficulty: "easy",
    adaptive: false, allowHints: true, showCoach: true, askConfidence: false,
    showInteractiveExplanations: true, focusMode: false,
    reviewAfterEach: true, reviewOnlyOnCompletion: false, minCoachIntervalMs: 60_000,
  },
  flashcards: {
    name: "flashcards", defaultGoal: "memorize", startDifficulty: "easy",
    adaptive: true, allowHints: false, showCoach: true, askConfidence: true,
    showInteractiveExplanations: false, focusMode: true,
    reviewAfterEach: false, reviewOnlyOnCompletion: true, minCoachIntervalMs: 60_000,
  },
  quiz: {
    name: "quiz", defaultGoal: "practice", startDifficulty: "medium",
    adaptive: true, allowHints: true, showCoach: true, askConfidence: true,
    showInteractiveExplanations: true, focusMode: true,
    reviewAfterEach: true, reviewOnlyOnCompletion: false, minCoachIntervalMs: 45_000,
  },
  revision: {
    name: "revision", defaultGoal: "quick-revise", startDifficulty: "medium",
    adaptive: true, allowHints: false, showCoach: true, askConfidence: false,
    showInteractiveExplanations: false, focusMode: true,
    reviewAfterEach: false, reviewOnlyOnCompletion: true, minCoachIntervalMs: 90_000,
  },
  exam: {
    name: "exam", defaultGoal: "exam-prep", startDifficulty: "hard",
    adaptive: false, allowHints: false, showCoach: false, askConfidence: false,
    showInteractiveExplanations: false, focusMode: true,
    reviewAfterEach: false, reviewOnlyOnCompletion: true, minCoachIntervalMs: Number.POSITIVE_INFINITY,
  },
};

export function getProfile(name: SessionProfileName | undefined): SessionProfile {
  return PROFILES[name ?? "adaptive"];
}
