// Phase 7 — Daily Mission adapter.
// Turns MockInsight into a small set of mission candidates the existing
// Daily Mission engine can include.

import type { MockInsight } from "@/components/mock-tests/studio/review/insight-engine";

export type MockMissionCandidate = {
  id: string;
  title: string;
  description: string;
  kind: "recommended_mock" | "weak_topic" | "speed" | "revision" | "adaptive";
  estMinutes: number;
  priority: number;
};

export function buildMockMissionCandidates(insight: MockInsight): MockMissionCandidate[] {
  const out: MockMissionCandidate[] = [];

  if (insight.weaknesses[0]) {
    out.push({
      id: "mission_weak",
      title: `Weak topic drill: ${insight.weaknesses[0].key}`,
      description: `Boost your weakest topic (${insight.weaknesses[0].accuracy}% accuracy).`,
      kind: "weak_topic",
      estMinutes: 20,
      priority: 1,
    });
  }
  if (insight.time.pacingScore < 60) {
    out.push({
      id: "mission_speed",
      title: "Speed challenge",
      description: `Trim your average from ${insight.time.avgSecPerQ}s toward ${insight.time.recommendedPacingSec}s per question.`,
      kind: "speed",
      estMinutes: 15,
      priority: 2,
    });
  }
  if (insight.revisionPlan[0]) {
    out.push({
      id: "mission_revision",
      title: `Revision: ${insight.revisionPlan[0].key}`,
      description: insight.revisionPlan[0].reason,
      kind: "revision",
      estMinutes: 15,
      priority: 3,
    });
  }
  out.push({
    id: "mission_adaptive",
    title: "Adaptive mini-mock",
    description: "Let the engine tune difficulty to your current level.",
    kind: "adaptive",
    estMinutes: 25,
    priority: 4,
  });
  if (insight.performance.readiness >= 65) {
    out.push({
      id: "mission_full",
      title: "Attempt a full-length mock",
      description: "You're in exam-ready territory — simulate the real thing.",
      kind: "recommended_mock",
      estMinutes: 60,
      priority: 5,
    });
  }

  return out.sort((a, b) => a.priority - b.priority);
}
