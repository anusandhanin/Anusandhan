/**
 * Mind Maps V3 — per-map mastery store.
 *
 * Persists a `NodeMemory` record per node in localStorage keyed by mapId.
 * When no history exists yet (fresh map), we synthesise a *deterministic*
 * distribution so the Learning Heatmap has something meaningful to show
 * without ever fabricating data on the server. Users then correct it as
 * they revise — every write goes through `recordNodeMemory`.
 *
 * Pure module: no React, no framework imports.
 */
import type { MasteryTier, NodeMemory } from "./types";
import { tierFromMemory } from "./heatmap";

const STORAGE_PREFIX = "anusandhan.mindmaps.mastery.v1:";

export type MasteryMap = Record<string, NodeMemory>;

function key(mapId: string) {
  return STORAGE_PREFIX + mapId;
}

function safeLocal(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function loadMastery(mapId: string): MasteryMap {
  const ls = safeLocal();
  if (!ls) return {};
  try {
    const raw = ls.getItem(key(mapId));
    return raw ? (JSON.parse(raw) as MasteryMap) : {};
  } catch {
    return {};
  }
}

export function saveMastery(mapId: string, m: MasteryMap): void {
  const ls = safeLocal();
  if (!ls) return;
  try {
    ls.setItem(key(mapId), JSON.stringify(m));
  } catch {
    /* quota — ignore */
  }
}

export function recordNodeMemory(
  mapId: string,
  nodeId: string,
  patch: Partial<NodeMemory>,
): MasteryMap {
  const m = loadMastery(mapId);
  const prev = m[nodeId] ?? { createdAt: Date.now() };
  m[nodeId] = { ...prev, ...patch };
  saveMastery(mapId, m);
  return m;
}

/** Stable hash → 0..1, used only for the deterministic seed. */
function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/** Deterministic starter distribution so the heatmap has signal on maps
 *  the learner hasn't revised yet. Root is always "mastered" (they picked
 *  the topic), leaves lean unseen, mid-tiers are spread by hash. */
export function seedMasteryIfEmpty(
  mapId: string,
  nodes: { id: string; depth: number; isLeaf: boolean; isRoot: boolean }[],
): MasteryMap {
  const existing = loadMastery(mapId);
  if (Object.keys(existing).length > 0) return existing;
  const now = Date.now();
  const DAY = 86_400_000;
  const seeded: MasteryMap = {};
  for (const n of nodes) {
    const r = hash01(mapId + ":" + n.id);
    let tier: MasteryTier;
    if (n.isRoot) tier = "mastered";
    else if (n.isLeaf && r < 0.55) tier = "unseen";
    else if (r < 0.18) tier = "forgotten";
    else if (r < 0.42) tier = "weak";
    else if (r < 0.7) tier = "review";
    else tier = "mastered";
    seeded[n.id] = {
      createdAt: now - Math.floor(r * 60) * DAY,
      lastOpenedAt: tier === "unseen" ? undefined : now - Math.floor(r * 30) * DAY,
      lastRevisedAt: tier === "mastered" || tier === "review" ? now - Math.floor(r * 12) * DAY : undefined,
      masteryTier: tier,
      masteryTrend: tier === "mastered" ? 0.6 : tier === "weak" ? -0.4 : tier === "forgotten" ? -0.7 : 0.1,
      reviewDueAt: tier === "review" ? now - DAY : undefined,
      opens: tier === "unseen" ? 0 : Math.floor(r * 8) + 1,
    };
  }
  saveMastery(mapId, seeded);
  return seeded;
}

export interface MasterySummary {
  tiers: Record<string, MasteryTier>;
  counts: Record<MasteryTier, number>;
  total: number;
  /** 0..1 — average tier score. */
  overall: number;
}

const TIER_SCORE: Record<MasteryTier, number> = {
  mastered: 1,
  review: 0.65,
  weak: 0.35,
  forgotten: 0.15,
  unseen: 0,
};

export function summariseMastery(store: MasteryMap): MasterySummary {
  const counts: Record<MasteryTier, number> = {
    mastered: 0, review: 0, weak: 0, forgotten: 0, unseen: 0,
  };
  const tiers: Record<string, MasteryTier> = {};
  let sum = 0;
  let total = 0;
  for (const [id, mem] of Object.entries(store)) {
    const t = tierFromMemory(mem);
    tiers[id] = t;
    counts[t] += 1;
    sum += TIER_SCORE[t];
    total += 1;
  }
  return { tiers, counts, total, overall: total ? sum / total : 0 };
}
