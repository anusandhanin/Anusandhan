/**
 * Mind Maps V4 — Mini analytics.
 *
 * Deterministic aggregations over the current graph. Cheap enough to
 * run on every commit; the route memoises with `useMemo(deps=[map])`.
 */

import type { MasteryTier, NodeMeta } from "../v3/types";

export interface AnalyticsSnapshot {
  nodes: number;
  connections: number;
  crossLinks: number;
  masteryPct: number;
  coveragePct: number;
  weakAreas: number;
  revisionDue: number;
  estimatedStudyMinutes: number;
}

export interface AnalyticsInput {
  nodeCount: number;
  edgeCount: number;
  crossLinkCount: number;
  metaByNode: Record<string, NodeMeta | undefined>;
  nowMs?: number;
}

const TIER_WEIGHT: Record<MasteryTier, number> = {
  mastered: 1,
  review: 0.6,
  weak: 0.3,
  forgotten: 0.1,
  unseen: 0,
};

export function computeAnalytics(input: AnalyticsInput): AnalyticsSnapshot {
  const now = input.nowMs ?? Date.now();
  const metas = Object.values(input.metaByNode).filter(Boolean) as NodeMeta[];

  let masterySum = 0;
  let covered = 0;
  let weak = 0;
  let due = 0;

  metas.forEach((m) => {
    const tier = m.memory?.masteryTier ?? "unseen";
    masterySum += TIER_WEIGHT[tier];
    if (tier !== "unseen") covered += 1;
    if (tier === "weak" || tier === "forgotten") weak += 1;
    if (m.memory?.reviewDueAt && m.memory.reviewDueAt <= now) due += 1;
  });

  const total = Math.max(input.nodeCount, 1);
  return {
    nodes: input.nodeCount,
    connections: input.edgeCount,
    crossLinks: input.crossLinkCount,
    masteryPct: Math.round((masterySum / total) * 100),
    coveragePct: Math.round((covered / total) * 100),
    weakAreas: weak,
    revisionDue: due,
    estimatedStudyMinutes: Math.round(input.nodeCount * 1.5 + weak * 3 + due * 2),
  };
}

export function analyticsDelta(
  before: AnalyticsSnapshot,
  after: AnalyticsSnapshot,
): Partial<AnalyticsSnapshot> {
  const delta: Partial<AnalyticsSnapshot> = {};
  (Object.keys(after) as (keyof AnalyticsSnapshot)[]).forEach((k) => {
    if (before[k] !== after[k]) {
      // @ts-expect-error index write with dynamic key
      delta[k] = after[k] - before[k];
    }
  });
  return delta;
}
