/**
 * Mind Maps V3 — smart revision queue.
 *
 * Turns a map + its mastery record into an ordered study queue.
 * Priority (descending):
 *   1. forgotten (mastery = forgotten OR reviewDueAt in the past)
 *   2. weak
 *   3. high-PYQ (badge or tag === "PYQ")
 *   4. review (SM-2 due soon)
 *   5. prerequisites of everything already queued
 *   6. unseen leaves
 *
 * Time estimate uses a per-tier baseline plus a small depth multiplier.
 */
import type { GraphNode } from "./graph";
import { indexNodes, pathTo } from "./graph";
import type { MasteryMap } from "./mastery-store";
import type { MasteryTier, NodeBadge } from "./types";
import { tierFromMemory } from "./heatmap";

export type QueueReason =
  | "forgotten"
  | "weak"
  | "high-pyq"
  | "review-due"
  | "prerequisite"
  | "unseen";

export interface QueueItem {
  nodeId: string;
  title: string;
  reason: QueueReason;
  /** Priority score; higher = study first. */
  score: number;
  /** Suggested seconds to spend. */
  estimateSec: number;
  /** Breadcrumb from root (excludes root itself). */
  path: string[];
  tier: MasteryTier;
}

const BASELINE_SEC: Record<MasteryTier, number> = {
  forgotten: 120,
  weak: 90,
  review: 60,
  unseen: 75,
  mastered: 30,
};

const REASON_WEIGHT: Record<QueueReason, number> = {
  forgotten: 100,
  weak: 80,
  "high-pyq": 70,
  "review-due": 55,
  prerequisite: 40,
  unseen: 25,
};

export interface BuildQueueOptions {
  /** Optional per-node badge lookup so we can weight PYQ items. */
  badgeOf?: (nodeId: string) => NodeBadge[] | undefined;
  /** Optional per-node tag lookup ("PYQ", "Formula", ...). */
  tagOf?: (nodeId: string) => string | null | undefined;
  /** Total minutes the learner wants. Items past this cap are trimmed. */
  minutesCap?: number;
}

export function buildRevisionQueue(
  root: GraphNode,
  mastery: MasteryMap,
  opts: BuildQueueOptions = {},
): QueueItem[] {
  const idx = indexNodes(root);
  const items = new Map<string, QueueItem>();
  const now = Date.now();

  const push = (nodeId: string, reason: QueueReason) => {
    if (items.has(nodeId)) {
      // Upgrade to strongest reason if this pass is more urgent.
      const existing = items.get(nodeId)!;
      if (REASON_WEIGHT[reason] > REASON_WEIGHT[existing.reason]) {
        existing.reason = reason;
        existing.score = REASON_WEIGHT[reason];
      }
      return;
    }
    const n = idx.get(nodeId);
    if (!n) return;
    const mem = mastery[nodeId];
    const tier: MasteryTier = mem ? tierFromMemory(mem) : "unseen";
    const path = pathTo(root, nodeId).slice(1, -1).map((p) => p.title);
    items.set(nodeId, {
      nodeId,
      title: n.title,
      reason,
      score: REASON_WEIGHT[reason],
      estimateSec: BASELINE_SEC[tier] + Math.min(60, path.length * 8),
      path,
      tier,
    });
  };

  // 1–4: mastery-driven passes
  idx.forEach((_n, id) => {
    if (id === root.id) return;
    const mem = mastery[id];
    const tier: MasteryTier = mem ? tierFromMemory(mem) : "unseen";
    const badges = opts.badgeOf?.(id) ?? [];
    const tag = opts.tagOf?.(id);
    const isPyq =
      tag === "PYQ" ||
      badges.includes("high-pyq-weight") ||
      badges.includes("frequently-incorrect");
    if (tier === "forgotten") push(id, "forgotten");
    else if (mem?.reviewDueAt && mem.reviewDueAt < now) push(id, "review-due");
    else if (tier === "weak") push(id, "weak");
    else if (isPyq) push(id, "high-pyq");
    else if (tier === "review") push(id, "review-due");
  });

  // 5: prerequisites — ancestors of anything already queued
  const seed = Array.from(items.keys());
  for (const id of seed) {
    for (const anc of pathTo(root, id).slice(1, -1)) {
      if (!items.has(anc.id)) push(anc.id, "prerequisite");
    }
  }

  // 6: unseen leaves fill remaining budget
  idx.forEach((n, id) => {
    if (items.has(id) || id === root.id) return;
    if (!(n.children?.length)) push(id, "unseen");
  });

  const ordered = Array.from(items.values()).sort((a, b) => b.score - a.score);
  if (opts.minutesCap == null) return ordered;
  const capSec = opts.minutesCap * 60;
  let acc = 0;
  const out: QueueItem[] = [];
  for (const it of ordered) {
    if (acc + it.estimateSec > capSec && out.length > 0) break;
    out.push(it);
    acc += it.estimateSec;
  }
  return out;
}

export function totalMinutes(queue: QueueItem[]): number {
  return Math.round(queue.reduce((s, q) => s + q.estimateSec, 0) / 60);
}
