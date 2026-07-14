/**
 * LearningContext — universal snapshot every capability receives.
 *
 * Every field is optional so callers can supply whatever they already
 * have from their surface (Home, Classroom, Reader, Exam Hub, Planner,
 * Raman, Search, Notifications). Nothing here fetches or recomputes any
 * of those sources; the registry / orchestrator pass this through.
 */

import type { LearningIntent } from "./intents";

export type LearningMode =
  | "study" | "practice" | "revision" | "assessment"
  | "exploration" | "recovery" | "mentor";

export interface LearningContext {
  student?: {
    id?: string;
    name?: string;
    classLevel?: string;
    goals?: string[];
  };

  exam?: string;
  examId?: string;
  subject?: string;
  subjectId?: string;
  chapter?: string;
  chapterId?: string;
  topic?: string;
  concept?: string;
  conceptId?: string;

  sessionId?: string;
  attemptId?: string;

  learningMode?: LearningMode;
  intent?: LearningIntent;

  difficulty?: "easy" | "medium" | "hard" | "expert";
  confidence?: number;
  mastery?: number;
  retention?: number;
  progress?: number;
  streak?: number;

  recommendationSource?: string;
  timeAvailableMin?: number;
  examCountdownDays?: number;

  /** Free-form pass-through for capability-specific extras. */
  extras?: Record<string, unknown>;
}

export function mergeContext(
  base: LearningContext | undefined,
  patch: LearningContext | undefined,
): LearningContext {
  return {
    ...(base ?? {}),
    ...(patch ?? {}),
    student: { ...(base?.student ?? {}), ...(patch?.student ?? {}) },
    extras: { ...(base?.extras ?? {}), ...(patch?.extras ?? {}) },
  };
}
