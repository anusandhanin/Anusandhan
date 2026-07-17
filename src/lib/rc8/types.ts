/**
 * RC8 — Adaptive Learning Orchestration: shared types.
 *
 * Additive to RC6/RC7. No schema changes, no new routes.
 * Every recommendation the product surfaces should originate here so
 * Home, Classroom, Raman, Exam Hub, Mock and Revision speak with one
 * voice.
 */
import type { ContinuitySnapshot } from "@/lib/rc7/continuity";

/** Where a recommendation may appear. Used to shape copy and priority. */
export type Surface =
  | "home"
  | "classroom"
  | "raman"
  | "exam-hub"
  | "mock-review"
  | "revision"
  | "profile";

/** Canonical reason vocabulary — every ranked action carries one. */
export type ActionReason =
  | "resume"          // in-flow continuity
  | "mock-review"     // fresh mock waiting for review
  | "revision-due"    // spaced retention protection
  | "weak-quiz-retry" // low-mastery quiz recently attempted
  | "mission"         // today's chosen focus
  | "follow-up"       // Raman said "come back to this"
  | "explore";        // fallback, invite exploration

export interface RankedAction {
  id: string;
  label: string;
  description: string;
  href: string;
  reason: ActionReason;
  /** 0–100. Higher wins. Used for deterministic ordering. */
  score: number;
  /** Optional context payload for cards that show more (progress, etc). */
  meta?: Record<string, unknown>;
}

/** Signals fed into the orchestrator. All optional — resolver degrades gracefully. */
export interface OrchestrationSignals {
  userId: string;
  now?: number;
  continuity?: ContinuitySnapshot | null;
  mission?: { headline: string; href: string; rationale?: string } | null;
  revisionDueCount?: number;
  pendingMockReviewId?: string | null;
  weakQuizRetryId?: string | null;
  ramanFollowUp?: { title: string; href: string } | null;
  /** Overall readiness band from RC6, if computed. */
  readinessBand?: "low" | "building" | "on-track" | "strong" | null;
  /** Consecutive-day streak, if known. */
  streakDays?: number;
  /** Minutes the student says they have (from planner or session picker). */
  minutesAvailable?: number;
  /** Time since last activity, minutes. Used for "welcome back" copy. */
  minutesSinceActive?: number;
}

/** Which adaptive Home sections are relevant right now. */
export type HomeSectionKey =
  | "resume-study"
  | "todays-mission"
  | "needs-review"
  | "upcoming-mock"
  | "raman-follow-up"
  | "recent-achievement";

export interface HomeLayout {
  visible: HomeSectionKey[];
  /** Same order the UI should render. */
  order: HomeSectionKey[];
}
