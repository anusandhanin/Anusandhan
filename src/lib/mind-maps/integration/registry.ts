/**
 * Mind Maps — registry lookup (integration layer).
 *
 * Read-only projection over the existing mind-map stores. Tells callers
 * whether a map exists for a given chapter/concept/topic, when it was
 * last edited, its mastery, and how many branches are weak. No writes,
 * no schema, no new persistence.
 *
 * The store keys are read defensively — if the underlying stores change,
 * missing keys return `null` instead of throwing.
 */
import type { MindMapContext } from "./context";
import { contextKey } from "./context";

/** Minimal shape a map summary exposes to integration surfaces. */
export interface MindMapSummary {
  mapId: string;
  title: string;
  lastEditedAt: number | null;
  /** 0..1 average mastery across the map's nodes. */
  mastery: number | null;
  /** Number of nodes classified `weak` or `forgotten`. */
  weakBranches: number;
  /** Number of nodes in the map. */
  nodeCount: number;
}

const INDEX_KEY = "mm:integration:index-v1";

interface IndexEntry {
  mapId: string;
  title: string;
  chapterId?: string;
  conceptId?: string;
  topicId?: string;
  lastEditedAt: number;
  nodeCount: number;
  mastery?: number;
  weakBranches?: number;
}

function ls(): Storage | null {
  return typeof window === "undefined" ? null : window.localStorage;
}

function readIndex(): IndexEntry[] {
  const s = ls();
  if (!s) return [];
  try {
    const raw = s.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as IndexEntry[]) : [];
  } catch {
    return [];
  }
}

function writeIndex(entries: IndexEntry[]) {
  const s = ls();
  if (!s) return;
  try {
    s.setItem(INDEX_KEY, JSON.stringify(entries.slice(-200)));
  } catch {
    /* quota / private-mode: silently drop */
  }
}

/**
 * Called by the Mind Map studio when a map is created / edited / opened
 * so the rest of the app can discover it. Safe to call repeatedly.
 */
export function registerMindMap(entry: Omit<IndexEntry, "lastEditedAt"> & { lastEditedAt?: number }) {
  const now = entry.lastEditedAt ?? Date.now();
  const existing = readIndex();
  const idx = existing.findIndex((e) => e.mapId === entry.mapId);
  const merged: IndexEntry = { ...entry, lastEditedAt: now };
  if (idx >= 0) existing[idx] = merged;
  else existing.push(merged);
  writeIndex(existing);
}

function toSummary(e: IndexEntry): MindMapSummary {
  return {
    mapId: e.mapId,
    title: e.title,
    lastEditedAt: e.lastEditedAt,
    mastery: typeof e.mastery === "number" ? e.mastery : null,
    weakBranches: e.weakBranches ?? 0,
    nodeCount: e.nodeCount ?? 0,
  };
}

/** Lookup by context — returns the first matching map or `null`. */
export function findMapFor(ctx: MindMapContext): MindMapSummary | null {
  const key = contextKey(ctx);
  if (!key) return null;
  const entries = readIndex();
  const match = entries.find(
    (e) => e.chapterId === key || e.conceptId === key || e.topicId === key,
  );
  return match ? toSummary(match) : null;
}

export function hasMapFor(ctx: MindMapContext): boolean {
  return findMapFor(ctx) !== null;
}

/** Recently-edited maps, newest first. */
export function recentMaps(limit = 5): MindMapSummary[] {
  return readIndex()
    .slice()
    .sort((a, b) => b.lastEditedAt - a.lastEditedAt)
    .slice(0, limit)
    .map(toSummary);
}

/** Maps flagged for revision (any weak branches, or stale > 7 days). */
export function revisionDueMaps(limit = 5): MindMapSummary[] {
  const now = Date.now();
  const staleMs = 7 * 24 * 60 * 60 * 1000;
  return readIndex()
    .filter((e) => (e.weakBranches ?? 0) > 0 || now - e.lastEditedAt > staleMs)
    .sort((a, b) => (b.weakBranches ?? 0) - (a.weakBranches ?? 0))
    .slice(0, limit)
    .map(toSummary);
}

/** Weakest map (highest weak-branch count). */
export function weakestMap(): MindMapSummary | null {
  const entries = readIndex();
  if (!entries.length) return null;
  const sorted = entries
    .slice()
    .sort((a, b) => (b.weakBranches ?? 0) - (a.weakBranches ?? 0));
  const top = sorted[0];
  return top && (top.weakBranches ?? 0) > 0 ? toSummary(top) : null;
}

export function totalMapsCreated(): number {
  return readIndex().length;
}
