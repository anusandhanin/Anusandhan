// Shared derived view-model for the Mock Test Studio dashboard.
// Every dashboard slot consumes this — no slot recomputes anything itself.

import { useMemo } from "react";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";

export type SubjectStat = { key: string; total: number; correct: number; accuracy: number };

export type MockRecommendationKind =
  | "continue"
  | "weak_subject"
  | "revision"
  | "full_length"
  | "speed"
  | "accuracy"
  | "first_mock";

export type MockRecommendation = {
  id: string;
  kind: MockRecommendationKind;
  title: string;
  reason: string;
  actionLabel: string;
  action: "continue" | "create" | "library" | "pyq";
  emphasis?: boolean;
};

export type MockDashboardMetrics = {
  // Counts
  totalTests: number;
  totalAttempts: number;
  submittedAttempts: MockAttempt[];
  // Session
  continueAttempt: MockAttempt | null;
  continueTest: MockTest | null;
  // Performance
  avgAccuracy: number;
  bestAccuracy: number;
  bestPercentile: number;
  studyTimeSec: number;
  avgSecPerQuestion: number;
  streakDays: number;
  trendDelta: number; // last 3 vs previous 3 (% points)
  readiness: number; // 0–100
  percentileEstimate: number; // 1–99
  // Segmentation
  weakSubjects: SubjectStat[];
  strongSubjects: SubjectStat[];
  // Timeline
  recentTests: MockTest[];
  recentAttempts: MockAttempt[];
  nextScheduled: { test: MockTest; daysTo: number } | null;
  // Guidance
  recommendations: MockRecommendation[];
};

function computeSubjectStats(
  tests: MockTest[],
  submitted: MockAttempt[],
): SubjectStat[] {
  const acc: Record<string, { c: number; t: number }> = {};
  for (const a of submitted) {
    const test = tests.find((t) => t.id === a.testId);
    if (!test) continue;
    const testAcc = (a.accuracy ?? 0) / 100;
    for (const q of test.questions) {
      const k = q.subject || "General";
      acc[k] = acc[k] || { c: 0, t: 0 };
      acc[k].t++;
      const ans = a.answers[q.id];
      const attempted = ans && (ans.selected !== undefined || !!ans.text);
      if (attempted) acc[k].c += testAcc; // proportional; avoids RNG
    }
  }
  return Object.entries(acc).map(([key, v]) => ({
    key,
    total: v.t,
    correct: Math.round(v.c),
    accuracy: v.t ? (v.c / v.t) * 100 : 0,
  }));
}

function computeStreak(submitted: MockAttempt[]): number {
  const days = new Set(
    submitted.map((a) => new Date(a.submittedAt || a.startedAt).toDateString()),
  );
  let streak = 0;
  const cursor = new Date();
  while (days.has(cursor.toDateString())) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function buildRecommendations(input: {
  continueAttempt: MockAttempt | null;
  submitted: MockAttempt[];
  weak: SubjectStat[];
  avgAccuracy: number;
  avgSecPerQuestion: number;
  totalTests: number;
}): MockRecommendation[] {
  const recs: MockRecommendation[] = [];

  if (input.continueAttempt) {
    recs.push({
      id: "continue",
      kind: "continue",
      title: "Resume your unfinished mock",
      reason: "You have a test in progress. Pick up where you left off.",
      actionLabel: "Continue",
      action: "continue",
      emphasis: true,
    });
  }

  if (input.totalTests === 0) {
    recs.push({
      id: "first",
      kind: "first_mock",
      title: "Generate your first mock",
      reason: "Set a baseline in ~20 minutes to unlock personalized guidance.",
      actionLabel: "Generate",
      action: "create",
      emphasis: true,
    });
  }

  if (input.weak[0]) {
    const w = input.weak[0];
    recs.push({
      id: `weak-${w.key}`,
      kind: "weak_subject",
      title: `Practice ${w.key}`,
      reason: `Your accuracy here is ${Math.round(w.accuracy)}%. A short targeted mock builds it back up.`,
      actionLabel: "Drill topic",
      action: "create",
    });
  }

  if (input.submitted.length >= 3 && input.avgAccuracy < 60) {
    recs.push({
      id: "revision",
      kind: "revision",
      title: "Take a revision mock",
      reason: `Average accuracy is ${Math.round(input.avgAccuracy)}%. Consolidate what you know before adding new topics.`,
      actionLabel: "Revise",
      action: "create",
    });
  }

  if (input.submitted.length >= 2 && input.avgSecPerQuestion > 90) {
    recs.push({
      id: "speed",
      kind: "speed",
      title: "Work on pace",
      reason: `You spend ~${Math.round(input.avgSecPerQuestion)}s per question. A timed mini-mock trains speed.`,
      actionLabel: "Speed test",
      action: "create",
    });
  }

  if (input.submitted.length >= 5) {
    recs.push({
      id: "full",
      kind: "full_length",
      title: "Attempt a full-length simulation",
      reason: "You're ready to benchmark under real exam conditions.",
      actionLabel: "Full-length",
      action: "create",
    });
  }

  return recs.slice(0, 4);
}

export function buildMockDashboardMetrics(input: {
  tests: MockTest[];
  attempts: MockAttempt[];
  continueId: string | null;
}): MockDashboardMetrics {
  const { tests, attempts, continueId } = input;
  const submitted = attempts.filter((a) => a.status === "submitted");
  const continueAttempt =
    (continueId
      ? attempts.find((a) => a.id === continueId && a.status === "in_progress")
      : null)
    ?? attempts.find((a) => a.status === "in_progress")
    ?? null;
  const continueTest = continueAttempt
    ? tests.find((t) => t.id === continueAttempt.testId) ?? null
    : null;

  const avgAccuracy = submitted.length
    ? submitted.reduce((s, a) => s + (a.accuracy || 0), 0) / submitted.length
    : 0;
  const bestAccuracy = submitted.reduce((m, a) => Math.max(m, a.accuracy || 0), 0);
  const studyTimeSec = submitted.reduce((s, a) => s + (a.durationUsedSec || 0), 0);
  const totalQuestionsAttempted = submitted.reduce((s, a) => {
    const t = tests.find((x) => x.id === a.testId);
    return s + (t?.questions.length ?? 0);
  }, 0);
  const avgSecPerQuestion = totalQuestionsAttempted
    ? studyTimeSec / totalQuestionsAttempted
    : 0;

  const subjects = computeSubjectStats(tests, submitted);
  const weakSubjects = [...subjects]
    .filter((s) => s.total >= 3)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 3);
  const strongSubjects = [...subjects]
    .filter((s) => s.total >= 3)
    .sort((a, b) => b.accuracy - a.accuracy)
    .slice(0, 3);

  const last3 = submitted.slice(0, 3);
  const prev3 = submitted.slice(3, 6);
  const avg = (xs: MockAttempt[]) =>
    xs.length ? xs.reduce((s, a) => s + (a.accuracy || 0), 0) / xs.length : 0;
  const trendDelta = Math.round(avg(last3) - avg(prev3));

  const readiness = Math.min(
    100,
    Math.round(avgAccuracy * 0.6 + Math.min(submitted.length, 20) * 2),
  );
  const percentileEstimate = Math.min(99, Math.max(1, Math.round(readiness * 0.95 + 5)));
  const bestPercentile = Math.min(99, Math.max(1, Math.round(bestAccuracy * 0.95 + 5)));

  const recentTests = [...tests].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6);
  const recentAttempts = [...submitted]
    .sort((a, b) => (b.submittedAt || b.startedAt) - (a.submittedAt || a.startedAt))
    .slice(0, 5);

  const upcoming = tests
    .filter((t) => t.scheduledAt && t.scheduledAt > Date.now())
    .sort((a, b) => (a.scheduledAt || 0) - (b.scheduledAt || 0))[0];
  const nextScheduled = upcoming
    ? {
        test: upcoming,
        daysTo: Math.max(
          0,
          Math.ceil(((upcoming.scheduledAt || 0) - Date.now()) / 86_400_000),
        ),
      }
    : null;

  const streakDays = computeStreak(submitted);

  const recommendations = buildRecommendations({
    continueAttempt,
    submitted,
    weak: weakSubjects,
    avgAccuracy,
    avgSecPerQuestion,
    totalTests: tests.length,
  });

  return {
    totalTests: tests.length,
    totalAttempts: submitted.length,
    submittedAttempts: submitted,
    continueAttempt,
    continueTest,
    avgAccuracy: Math.round(avgAccuracy),
    bestAccuracy: Math.round(bestAccuracy),
    bestPercentile,
    studyTimeSec,
    avgSecPerQuestion: Math.round(avgSecPerQuestion),
    streakDays,
    trendDelta,
    readiness,
    percentileEstimate,
    weakSubjects,
    strongSubjects,
    recentTests,
    recentAttempts,
    nextScheduled,
    recommendations,
  };
}

export function useMockDashboardMetrics(input: {
  tests: MockTest[];
  attempts: MockAttempt[];
  continueId: string | null;
}): MockDashboardMetrics {
  return useMemo(
    () => buildMockDashboardMetrics(input),
    [input.tests, input.attempts, input.continueId],
  );
}

export function formatHours(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}
