// Phase 7 — Raman Mentor adapter.
// Projects the shared MockInsight into the shape Raman already consumes
// for coaching context. Raman never recomputes analytics.

import type { MockInsight } from "@/components/mock-tests/studio/review/insight-engine";

export type MockContextForRaman = {
  readiness: number;
  predictedPercentile: number;
  confidence: "low" | "medium" | "high";
  momentum: "improving" | "steady" | "declining";
  strongestTopics: string[];
  weakestTopics: string[];
  revisionPriorities: Array<{ topic: string; reason: string }>;
  topMistakeCategory: string | null;
  recommendedActions: Array<{ title: string; description: string }>;
};

export function buildMockContextForRaman(insight: MockInsight): MockContextForRaman {
  return {
    readiness: insight.performance.readiness,
    predictedPercentile: insight.performance.predictedPercentile,
    confidence: insight.performance.examConfidence,
    momentum: insight.performance.momentum,
    strongestTopics: insight.strengths.map((s) => s.key),
    weakestTopics: insight.weaknesses.map((w) => w.key),
    revisionPriorities: insight.revisionPlan.map((r) => ({ topic: r.key, reason: r.reason })),
    topMistakeCategory: insight.mistakes[0]?.label ?? null,
    recommendedActions: insight.actions.slice(0, 4).map((a) => ({
      title: a.title,
      description: a.description,
    })),
  };
}
