// Phase 7 — Knowledge Graph adapter.
// Produces mastery/confidence/retention deltas that the existing knowledge
// graph service can apply. This module never writes to storage.

import type { MockInsight } from "@/components/mock-tests/studio/review/insight-engine";

export type MockKnowledgeDelta = {
  topic: string;
  masteryDelta: number;   // -1..+1
  confidenceDelta: number;
  retentionDelta: number;
  weaknessFlag: boolean;
};

export function buildMockKnowledgeDeltas(insight: MockInsight): MockKnowledgeDelta[] {
  const deltas: MockKnowledgeDelta[] = [];

  insight.strengths.forEach((s) => {
    const scale = s.confidence === "high" ? 0.15 : s.confidence === "medium" ? 0.1 : 0.05;
    deltas.push({
      topic: s.key,
      masteryDelta: +(scale * ((s.accuracy - 60) / 40)).toFixed(3),
      confidenceDelta: +scale.toFixed(3),
      retentionDelta: +(scale * 0.5).toFixed(3),
      weaknessFlag: false,
    });
  });

  insight.weaknesses.forEach((w) => {
    const severity = w.severity === "high" ? 0.2 : w.severity === "medium" ? 0.12 : 0.06;
    deltas.push({
      topic: w.key,
      masteryDelta: -severity,
      confidenceDelta: -severity,
      retentionDelta: -severity * 0.5,
      weaknessFlag: true,
    });
  });

  return deltas;
}
