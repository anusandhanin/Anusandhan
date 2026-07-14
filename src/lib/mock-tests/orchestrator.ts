/**
 * Mock Tests orchestration layer.
 *
 * One shared engine lives at /ai/mock-tests. This module resolves the
 * launch context and delivers it to the engine via the launch-bus so
 * URLs stay stable (`/ai/mock-tests`) and every entry point uses the
 * same MockLaunchPayload contract.
 *
 * `buildLaunchUrl` is retained for back-compat; new callers should use
 * `launchMockTest` / `launchLinkProps`.
 */

import type { MouseEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  loadAttempts,
  loadContinue,
  loadTests,
  type MockAttempt,
  type MockTest,
} from "@/lib/mock-tests";
import { publishLaunchPayload } from "./launch-bus";
import {
  MOCK_LAUNCH_ROUTE,
  type MockLaunchMetadata,
  type MockLaunchMode,
  type MockLaunchPayload,
  type MockLaunchScope,
  type MockLaunchSource,
} from "./launch-contract";

export type { MockLaunchPayload, MockLaunchMode, MockLaunchScope, MockLaunchSource, MockLaunchMetadata };

/** @deprecated Legacy shape kept so existing callers keep compiling. */
export interface MockLaunchContext {
  scope: MockLaunchScope | "resume";
  mode?: MockLaunchMode;
  examId?: string;
  examName?: string;
  subject?: string;
  chapter?: string;
  attemptId?: string;
  label?: string;
  origin?: MockLaunchSource | "nav";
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

/** Normalise a legacy MockLaunchContext into the new MockLaunchPayload. */
export function toLaunchPayload(ctx: MockLaunchContext): MockLaunchPayload {
  const scope: MockLaunchScope = ctx.scope === "resume" ? "generic" : ctx.scope;
  const mode: MockLaunchMode = ctx.scope === "resume" ? "resume" : (ctx.mode ?? "create");
  const origin: MockLaunchSource =
    ctx.origin === "nav" || !ctx.origin ? "unknown" : (ctx.origin as MockLaunchSource);
  return {
    source: origin,
    mode,
    scope,
    metadata: {
      examId: ctx.examId,
      examName: ctx.examName,
      subject: ctx.subject,
      chapter: ctx.chapter,
      attemptId: ctx.attemptId,
      label: ctx.label,
    },
  };
}

/**
 * Pick the right launch context from an entry point. Kept for callers
 * that still use the legacy shape. Prefers resuming an in-progress
 * attempt.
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
  if (hint.chapter) return { ...hint, scope: "chapter" };
  if (hint.subject) return { ...hint, scope: "subject" };
  if (hint.examId || hint.examName) return { ...hint, scope: "exam" };
  return { ...hint, scope: "generic" };
}

/**
 * Legacy URL builder. Returns the stable Mock Test route with an empty
 * search object; the payload is delivered via the launch-bus. Kept so
 * existing `<Link to={link.to} search={link.search}>` sites do not
 * break.
 */
export function buildLaunchUrl(ctx: MockLaunchContext): {
  to: typeof MOCK_LAUNCH_ROUTE;
  search: Record<string, string | undefined>;
} {
  // Publish the payload so a click that navigates via <Link> still
  // primes the engine. Rendering many links updates the same payload;
  // the last click wins because the bus is single-slot + short TTL.
  if (typeof window !== "undefined") {
    publishLaunchPayload(toLaunchPayload(ctx));
  }
  return { to: MOCK_LAUNCH_ROUTE, search: {} };
}

/**
 * Preferred imperative API. Publishes the payload to the bus and
 * navigates to the stable Mock Test route.
 */
export function launchMockTest(payload: MockLaunchPayload, navigate: (opts: { to: typeof MOCK_LAUNCH_ROUTE }) => void): void {
  publishLaunchPayload(payload);
  navigate({ to: MOCK_LAUNCH_ROUTE });
}

/** Hook helper for components that want to launch imperatively. */
export function useLaunchMockTest(): (payload: MockLaunchPayload) => void {
  const navigate = useNavigate();
  return (payload) => launchMockTest(payload, (opts) => navigate(opts));
}

/**
 * Props helper for `<Link>` / `<a>`-style entry points. Ensures the
 * payload is written to the bus at click time (not render time), so a
 * shelf of many links doesn't overwrite each other.
 */
export function launchLinkProps(payload: MockLaunchPayload): {
  to: typeof MOCK_LAUNCH_ROUTE;
  onClick: (e: MouseEvent) => void;
} {
  return {
    to: MOCK_LAUNCH_ROUTE,
    onClick: () => publishLaunchPayload(payload),
  };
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
