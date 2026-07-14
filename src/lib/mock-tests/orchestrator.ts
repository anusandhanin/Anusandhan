/**
 * Mock Tests orchestration layer.
 *
 * One shared engine lives at /ai/mock-tests. This module decides the
 * launch context (resume vs chapter/subject/exam scope) and builds the
 * URL that opens the engine in the right initial view. It does NOT
 * re-implement the engine or duplicate any state.
 */

import {
  loadAttempts,
  loadContinue,
  loadTests,
  type MockAttempt,
  type MockTest,
} from "@/lib/mock-tests";

export type MockLaunchScope = "resume" | "chapter" | "subject" | "exam" | "generic";
export type MockLaunchMode =
  | "full"
  | "sectional"
  | "topic"
  | "pyq"
  | "adaptive"
  | "timed"
  | "untimed";

export interface MockLaunchContext {
  scope: MockLaunchScope;
  mode?: MockLaunchMode;
  examId?: string;
  examName?: string;
  subject?: string;
  chapter?: string;
  attemptId?: string;
  label?: string;
  origin?: "home" | "classroom" | "exam-hub" | "raman" | "nav";
}

export interface ResumeState {
  test: MockTest;
  attempt: MockAttempt;
  answered: number;
  total: number;
  pct: number;
  remainingMin: number;
  remainingQuestions: number;
  lastOpenedAt: number;
  examLabel: string;
  subjectLabel?: string;
  chapterLabel?: string;
}

/** Read the current in-progress attempt, if any. Safe on server. */
export function getResumeState(): ResumeState | null {
  if (typeof window === "undefined") return null;
  const id = loadContinue();
  if (!id) return null;
  const attempts = loadAttempts();
  const attempt = attempts.find((a) => a.id === id && a.status === "in_progress");
  if (!attempt) return null;
  const test = loadTests().find((t) => t.id === attempt.testId);
  if (!test) return null;
  const answered = Object.values(attempt.answers).filter(
    (a) => a && (a.selected !== undefined || !!a.text),
  ).length;
  const total = test.questions.length;
  const pct = total ? Math.round((answered / total) * 100) : 0;
  const remainingSec = Math.max(0, test.durationMinutes * 60 - attempt.durationUsedSec);
  return {
    test,
    attempt,
    answered,
    total,
    pct,
    remainingMin: Math.ceil(remainingSec / 60),
    remainingQuestions: Math.max(0, total - answered),
    lastOpenedAt: attempt.startedAt,
    examLabel: test.exam,
    subjectLabel: test.subject,
    chapterLabel: test.chapters?.[0],
  };
}

/**
 * Pick the right launch context from an entry point. If an attempt is
 * in progress we always prefer resuming; otherwise fall back to the
 * scope hint provided by the caller (chapter/subject/exam/generic).
 */
export function pickLaunchContext(hint: Omit<MockLaunchContext, "scope"> & {
  chapterId?: string;
  subjectId?: string;
}): MockLaunchContext {
  const resume = getResumeState();
  if (resume) {
    return {
      scope: "resume",
      attemptId: resume.attempt.id,
      examName: resume.examLabel,
      subject: resume.subjectLabel,
      chapter: resume.chapterLabel,
      origin: hint.origin,
    };
  }
  if (hint.chapter) {
    return { ...hint, scope: "chapter" };
  }
  if (hint.subject) {
    return { ...hint, scope: "subject" };
  }
  if (hint.examId || hint.examName) {
    return { ...hint, scope: "exam" };
  }
  return { ...hint, scope: "generic" };
}

/** Build a deep link into the Mock Test engine for a given context. */
export function buildLaunchUrl(ctx: MockLaunchContext): {
  to: "/ai/mock-tests";
  search: Record<string, string | undefined>;
} {
  const search: Record<string, string | undefined> = {
    ctx: ctx.scope,
    origin: ctx.origin,
  };
  if (ctx.scope === "resume" && ctx.attemptId) search.attempt = ctx.attemptId;
  if (ctx.mode) search.mode = ctx.mode;
  if (ctx.examId) search.exam = ctx.examId;
  else if (ctx.examName) search.exam = ctx.examName;
  if (ctx.subject) search.subject = ctx.subject;
  if (ctx.chapter) search.chapter = ctx.chapter;
  if (ctx.label) search.label = ctx.label;
  return { to: "/ai/mock-tests", search };
}

/** Convenience: format "last opened" relative time. */
export function formatLastOpened(ts?: number): string {
  if (!ts) return "Just now";
  const diff = Date.now() - ts;
  const mins = Math.max(1, Math.round(diff / 60_000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return `${days}d ago`;
}
