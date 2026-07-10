// Phase 7 — Home Dashboard adapter.
// Shapes the shared MockDashboardMetrics + MockInsight into the compact
// summary the Home surface renders. No recomputation.

import type { MockDashboardMetrics } from "@/components/mock-tests/studio/dashboard/metrics";
import type { MockInsight } from "@/components/mock-tests/studio/review/insight-engine";
import { deepLinkForAction, type MockDeepLink } from "./deep-links";

export type MockHomeSummary = {
  hasData: boolean;
  latestMock: { id: string; title: string; accuracy: number; when: number } | null;
  readiness: number;
  predictedPercentile: number;
  weeklyAttempts: number;
  weeklyAccuracyDelta: number;
  continueMock: { id: string; title: string; resumeTo: MockDeepLink } | null;
  nextRecommendation: {
    title: string;
    reason: string;
    link: MockDeepLink;
  } | null;
};

export function buildMockHomeSummary(input: {
  metrics: MockDashboardMetrics;
  insight: MockInsight;
}): MockHomeSummary {
  const { metrics, insight } = input;
  const submitted = metrics.submittedAttempts;
  const latest = submitted[0] ?? null;
  const latestTest = latest ? metrics.recentTests.find((t) => t.id === latest.testId) : null;

  const now = Date.now();
  const weekAgo = now - 7 * 24 * 3600 * 1000;
  const weekly = submitted.filter((a) => (a.submittedAt ?? 0) >= weekAgo);
  const weeklyAcc = weekly.length
    ? weekly.reduce((s, a) => s + (a.accuracy ?? 0), 0) / weekly.length
    : 0;

  const cont = metrics.continueAttempt && metrics.continueTest
    ? {
        id: metrics.continueTest.id,
        title: metrics.continueTest.title,
        resumeTo: {
          to: "/ai/mock-tests",
          search: { section: "mocks", resume: metrics.continueAttempt.id },
          label: "Resume mock",
        } satisfies MockDeepLink,
      }
    : null;

  const top = insight.actions[0] ?? null;
  const nextRecommendation = top
    ? { title: top.title, reason: top.description, link: deepLinkForAction(top) }
    : null;

  return {
    hasData: insight.hasData,
    latestMock: latest && latestTest
      ? {
          id: latestTest.id,
          title: latestTest.title,
          accuracy: Math.round(latest.accuracy ?? 0),
          when: latest.submittedAt ?? 0,
        }
      : null,
    readiness: insight.performance.readiness,
    predictedPercentile: insight.performance.predictedPercentile,
    weeklyAttempts: weekly.length,
    weeklyAccuracyDelta: Math.round(weeklyAcc - metrics.avgAccuracy),
    continueMock: cont,
    nextRecommendation,
  };
}
