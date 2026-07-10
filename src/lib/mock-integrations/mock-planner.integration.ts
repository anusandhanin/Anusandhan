// Phase 7 — Study Planner adapter.
// Converts insight into revision blocks the Planner can schedule.

import type { MockInsight, RecommendedAction } from "@/components/mock-tests/studio/review/insight-engine";

export type MockPlannerBlock = {
  id: string;
  title: string;
  topic?: string;
  kind: "revision" | "practice" | "mock" | "flashcards" | "notes";
  estMinutes: number;
  priority: number;
  reason: string;
};

const KIND_BY_ACTION: Record<RecommendedAction["kind"], MockPlannerBlock["kind"]> = {
  practice_weak_topic: "practice",
  attempt_pyq: "practice",
  read_notes: "notes",
  generate_flashcards: "flashcards",
  revise_mind_map: "revision",
  adaptive_mock: "mock",
  retry_mock: "mock",
  full_length: "mock",
};

const MINUTES_BY_KIND: Record<MockPlannerBlock["kind"], number> = {
  revision: 20,
  practice: 30,
  mock: 60,
  flashcards: 15,
  notes: 25,
};

export function buildMockPlannerBlocks(insight: MockInsight): MockPlannerBlock[] {
  const blocks: MockPlannerBlock[] = [];

  insight.revisionPlan.forEach((r) => {
    blocks.push({
      id: `rev_${r.key}`,
      title: `Revise ${r.key}`,
      topic: r.key,
      kind: "revision",
      estMinutes: MINUTES_BY_KIND.revision,
      priority: r.order,
      reason: r.reason,
    });
  });

  insight.actions.forEach((a) => {
    const kind = KIND_BY_ACTION[a.kind];
    blocks.push({
      id: `act_${a.id}`,
      title: a.title,
      kind,
      estMinutes: MINUTES_BY_KIND[kind],
      priority: 100 + a.priority,
      reason: a.description,
    });
  });

  return blocks.sort((a, b) => a.priority - b.priority);
}

export function suggestMockTypeForPlanner(
  insight: MockInsight,
): "full_length" | "adaptive" | "topic" | "revision" {
  if (!insight.hasData) return "adaptive";
  if (insight.performance.readiness >= 70) return "full_length";
  if (insight.weaknesses.length >= 3) return "topic";
  if (insight.performance.momentum === "declining") return "revision";
  return "adaptive";
}
