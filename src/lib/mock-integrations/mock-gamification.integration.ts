// Phase 7 — Gamification adapter.
// Maps a submitted attempt into reward candidates that the existing XP,
// coins, badge, streak, and achievement services can consume. This module
// only shapes data — it never awards anything itself.

import type { MockAttempt } from "@/lib/mock-tests";
import type { MockInsight } from "@/components/mock-tests/studio/review/insight-engine";

export type MockRewardCandidate = {
  xp: number;
  coins: number;
  badges: string[];
  achievements: string[];
  streakDelta: number;
};

export function buildMockRewardCandidate(input: {
  attempt: MockAttempt;
  insight: MockInsight;
}): MockRewardCandidate {
  const { attempt, insight } = input;
  const accuracy = attempt.accuracy ?? 0;

  const xp = Math.round(20 + accuracy * 1.5);
  const coins = Math.round(5 + accuracy / 10);

  const badges: string[] = [];
  const achievements: string[] = [];

  if (accuracy >= 90) badges.push("accuracy_expert");
  if (insight.performance.readiness >= 80) badges.push("mock_champion");
  if (insight.time.pacingScore >= 85) badges.push("speed_runner");
  if (insight.performance.momentum === "improving") achievements.push("consistency_master");
  if (insight.revisionPlan.length === 0 && insight.hasData) achievements.push("revision_hero");

  return { xp, coins, badges, achievements, streakDelta: 1 };
}
