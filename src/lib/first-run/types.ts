/**
 * First-Run Experience — types.
 *
 * The first-run layer is an ADDITIVE, read-only projection over existing
 * infrastructure (profiles, ai_notes, ai_flashcards, ai_quiz_attempts,
 * raman_messages, pdf_documents, learning_sessions, user_streaks). No new
 * tables, no new writes, no duplicated logic. Signals feed a beginner
 * checklist, a 7-day momentum plan, and beginner milestones.
 */

export type FirstSuccessKey =
  | "generate_note"
  | "ask_raman"
  | "upload_pdf"
  | "create_flashcards"
  | "solve_quiz";

export type MilestoneKey =
  | "first_note"
  | "first_flashcards"
  | "first_quiz"
  | "first_session"
  | "first_raman"
  | "streak_7"
  | "first_notebook";

export type FirstRunCounts = {
  notes: number;
  flashcards: number;
  quizAttempts: number;
  ramanMessages: number;
  pdfs: number;
  sessions: number;
  currentStreak: number;
};

export type FirstRunState = {
  /** Days elapsed since profile creation (0 = day of signup). */
  daysSinceSignup: number;
  /** Zero-indexed momentum-plan day (0..6), clamped. */
  planDayIndex: number;
  /** True when the user hasn't crossed any first-success milestone yet. */
  isFresh: boolean;
  /** True while the first week is still active. */
  inFirstWeek: boolean;
  counts: FirstRunCounts;
  successCompleted: Record<FirstSuccessKey, boolean>;
  milestonesUnlocked: Record<MilestoneKey, boolean>;
};
