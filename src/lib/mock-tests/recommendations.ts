/**
 * Mock Test recommendations — pure functions that read the shared
 * attempt / test store and produce ready-to-launch MockLaunchPayloads.
 *
 * Reused by Raman, Home, Classroom, Exam Hub and Daily Mission. No new
 * analytics; no duplicate calculations.
 */

import { loadAttempts, loadTests, type MockAttempt, type MockTest } from "@/lib/mock-tests";
import type { MockLaunchPayload, MockLaunchSource } from "./launch-contract";

export interface MockRecommendation {
  id: string;
  title: string;
  reason: string;
  priority: number; // 0..1
  payload: MockLaunchPayload;
}

export interface RecommendContext {
  source?: MockLaunchSource;
  examName?: string;
  subject?: string;
  chapter?: string;
  daysUntilExam?: number;
  now?: number;
}

export function recommendMocks(ctx: RecommendContext = {}): MockRecommendation[] {
  const source: MockLaunchSource = ctx.source ?? "recommendation";
  const tests = safe(() => loadTests());
  const attempts = safe(() => loadAttempts());
  const recs: MockRecommendation[] = [];

  const inProgress = attempts.find((a) => a.status === "in_progress");
  if (inProgress) {
    recs.push({
      id: `resume-${inProgress.id}`,
      title: "Resume your mock test",
      reason: "You have a mock in progress",
      priority: 0.95,
      payload: {
        source, mode: "resume", scope: "generic",
        metadata: { attemptId: inProgress.id },
      },
    });
  }

  const weak = detectWeakTopics(tests, attempts, ctx);
  if (weak.length > 0) {
    recs.push({
      id: `weak-${weak[0]}`,
      title: `Practice ${weak[0]}`,
      reason: "You've been struggling with this topic",
      priority: 0.8,
      payload: {
        source, mode: "weak-area", scope: "topic",
        metadata: {
          examName: ctx.examName, subject: ctx.subject, chapter: ctx.chapter,
          topic: weak[0], weakTopics: weak,
        },
      },
    });
  }

  if ((ctx.daysUntilExam ?? Infinity) <= 14 && ctx.examName) {
    recs.push({
      id: `full-${ctx.examName}`,
      title: "Attempt a full-length mock",
      reason: `Only ${ctx.daysUntilExam} days until your exam`,
      priority: 0.85,
      payload: {
        source, mode: "full", scope: "exam",
        metadata: { examName: ctx.examName, readiness: ctx.daysUntilExam },
      },
    });
  }

  const yesterdayWrong = countRecentWrong(attempts, ctx.now ?? Date.now());
  if (yesterdayWrong > 0) {
    recs.push({
      id: "revision",
      title: "Revision test from yesterday's mistakes",
      reason: `${yesterdayWrong} incorrect answers to lock in`,
      priority: 0.7,
      payload: {
        source, mode: "revision", scope: "generic",
        metadata: { label: "Yesterday's mistakes" },
      },
    });
  }

  if (ctx.chapter && !recs.some((r) => r.payload.mode === "create")) {
    recs.push({
      id: `chapter-${ctx.chapter}`,
      title: `10-question mock on ${ctx.chapter}`,
      reason: "You've completed this chapter",
      priority: 0.6,
      payload: {
        source, mode: "create", scope: "chapter",
        metadata: { chapter: ctx.chapter, subject: ctx.subject, examName: ctx.examName },
      },
    });
  }

  return recs.sort((a, b) => b.priority - a.priority);
}

function safe<T>(fn: () => T): T {
  try { return fn(); } catch { return [] as unknown as T; }
}

function detectWeakTopics(tests: MockTest[], attempts: MockAttempt[], ctx: RecommendContext): string[] {
  const testById = new Map(tests.map((t) => [t.id, t]));
  const tally = new Map<string, { wrong: number; total: number }>();
  attempts.filter((a) => a.status === "submitted").forEach((a) => {
    const t = testById.get(a.testId);
    if (!t) return;
    if (ctx.examName && t.exam !== ctx.examName) return;
    if (ctx.subject && t.subject !== ctx.subject) return;
    (t.chapters ?? []).forEach((ch) => {
      const cur = tally.get(ch) ?? { wrong: 0, total: 0 };
      cur.total += 1;
      if ((a.accuracy ?? 1) < 0.6) cur.wrong += 1;
      tally.set(ch, cur);
    });
  });
  return [...tally.entries()]
    .filter(([, v]) => v.total >= 2 && v.wrong / v.total >= 0.5)
    .sort((a, b) => b[1].wrong - a[1].wrong)
    .slice(0, 3)
    .map(([k]) => k);
}

function countRecentWrong(attempts: MockAttempt[], now: number): number {
  const dayMs = 86_400_000;
  return attempts
    .filter((a) => a.status === "submitted" && (a.submittedAt ?? 0) > now - 2 * dayMs)
    .reduce((sum, a) => sum + (a.wrong ?? 0), 0);
}
