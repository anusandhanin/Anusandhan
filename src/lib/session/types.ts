/**
 * Universal Learning Session — shared types (pure, no I/O).
 *
 * A Session is the "Learn → Understand → Practice → Master → Revise" arc
 * layered on top of any existing tool (Notes, Flashcards, Quiz, PYQ, Mock).
 */

export type SessionGoal =
  | "learn"
  | "memorize"
  | "quick-revise"
  | "practice"
  | "exam-prep"
  | "fix-weak"
  | "last-minute"
  | "confidence";

export type SessionPhase =
  | "prepare"
  | "learn"
  | "practice"
  | "review"
  | "reflect"
  | "next";

export type Difficulty = "easy" | "medium" | "hard" | "pyq";

export type Confidence = "high" | "some" | "guess";

export interface SessionAnswer {
  questionId: string;
  correct: boolean;
  difficulty: Difficulty;
  confidence?: Confidence;
  timeMs: number;
  conceptKey?: string;
}

export interface SessionState {
  id: string;
  goal: SessionGoal;
  phase: SessionPhase;
  scope: { kind: "chapter" | "topic" | "concept" | "pdf" | "mock"; label: string };
  startedAt: number;
  answers: SessionAnswer[];
  xp: number;
  completed: boolean;
}

export type SessionEventType =
  | "session_start"
  | "phase_change"
  | "answer"
  | "confidence"
  | "hint"
  | "mistake_cluster"
  | "next_action_taken"
  | "session_complete";

export interface SessionEvent {
  type: SessionEventType;
  at: number;
  data?: Record<string, unknown>;
}

export type NextActionKind =
  | "continue-chapter"
  | "revise-weak"
  | "practice-pyq"
  | "generate-flashcards"
  | "review-mistakes"
  | "take-mock"
  | "read-notes";

export interface NextAction {
  kind: NextActionKind;
  label: string;
  reason: string;
  estMinutes: number;
  href?: string;
}
