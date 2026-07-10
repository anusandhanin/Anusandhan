// Phase 7 — Notification adapter.
// Derives contextual notification candidates from insight + metrics.
// Does not enqueue anything itself — the existing notification pipeline
// decides what to deliver.

import type { MockDashboardMetrics } from "@/components/mock-tests/studio/dashboard/metrics";
import type { MockInsight } from "@/components/mock-tests/studio/review/insight-engine";

export type MockNotificationCandidate = {
  id: string;
  title: string;
  body: string;
  kind: "inactivity" | "weak_subject" | "ready_full_length" | "resume" | "milestone";
  priority: number;
};

const DAY_MS = 24 * 3600 * 1000;

export function buildMockNotificationCandidates(input: {
  metrics: MockDashboardMetrics;
  insight: MockInsight;
  now?: number;
}): MockNotificationCandidate[] {
  const now = input.now ?? Date.now();
  const { metrics, insight } = input;
  const out: MockNotificationCandidate[] = [];

  const last = metrics.submittedAttempts[0]?.submittedAt ?? 0;
  const daysSince = last ? Math.floor((now - last) / DAY_MS) : Infinity;
  if (metrics.submittedAttempts.length > 0 && daysSince >= 5) {
    out.push({
      id: "notif_inactivity",
      kind: "inactivity",
      title: "It's been a while",
      body: `You haven't attempted a mock in ${daysSince} days — keep momentum with a short one today.`,
      priority: 1,
    });
  }

  if (metrics.continueAttempt && metrics.continueTest) {
    out.push({
      id: "notif_resume",
      kind: "resume",
      title: "Resume your unfinished mock",
      body: `Pick up "${metrics.continueTest.title}" where you left off.`,
      priority: 2,
    });
  }

  const weak = insight.weaknesses[0];
  if (weak && weak.severity !== "low") {
    out.push({
      id: "notif_weak",
      kind: "weak_subject",
      title: `${weak.key} needs revision`,
      body: `Your accuracy is ${weak.accuracy}% — a focused topic drill will lift this quickly.`,
      priority: 3,
    });
  }

  if (insight.performance.readiness >= 70) {
    out.push({
      id: "notif_full_length",
      kind: "ready_full_length",
      title: "You're ready for a full-length mock",
      body: `Readiness at ${insight.performance.readiness}% — simulate the real exam.`,
      priority: 4,
    });
  }

  return out.sort((a, b) => a.priority - b.priority);
}
