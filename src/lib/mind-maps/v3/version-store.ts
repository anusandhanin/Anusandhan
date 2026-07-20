/**
 * Mind Maps V3 — versioned time-machine store.
 *
 * Persists `MapVersion[]` per map in localStorage. Extends `history.ts`
 * with richer metadata (summary, branchesAdded/Removed, source, thumbnail
 * seed) so the History Drawer can render evolution cards without a
 * separate backend round-trip. All operations are pure/idempotent —
 * corruption falls back to an empty list rather than throwing.
 */
import type { MapVersion } from "./types";
import { diffCounts } from "./history";
import type { GraphNode } from "./graph";
import { indexNodes } from "./graph";

const PREFIX = "anusandhan.mindmaps.versions.v1:";
const MAX_VERSIONS = 32;

export type VersionSource = "ai" | "manual" | "restore" | "merge" | "import";

/** Extended metadata packed onto every snapshot. */
export interface VersionMeta {
  summary: string;
  branchesAdded: number;
  branchesRemoved: number;
  source: VersionSource;
  /** Deterministic thumbnail seed: root title + counts. Consumers can
   *  render a placeholder tile from this without loading the snapshot. */
  thumbSeed: string;
  /** Cached count of nodes for quick display. */
  nodeCount: number;
}

export interface RichVersion extends MapVersion {
  meta: VersionMeta;
}

function key(mapId: string) {
  return PREFIX + mapId;
}

function safeLS(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function loadVersions(mapId: string): RichVersion[] {
  const ls = safeLS();
  if (!ls) return [];
  try {
    const raw = ls.getItem(key(mapId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RichVersion[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveVersions(mapId: string, versions: RichVersion[]): void {
  const ls = safeLS();
  if (!ls) return;
  try {
    ls.setItem(key(mapId), JSON.stringify(versions));
  } catch {
    /* quota — silently ignore, versions are non-critical */
  }
}

/** Compute rich metadata by diffing this snapshot against the previous. */
export function buildMeta(
  next: GraphNode,
  previous: GraphNode | undefined,
  source: VersionSource,
  label?: string,
): VersionMeta {
  const counts = previous
    ? diffCounts(previous, next)
    : { added: indexNodes(next).size, removed: 0 };
  const nodeCount = indexNodes(next).size;
  const summary =
    label ??
    (previous
      ? `${counts.added} added · ${counts.removed} removed`
      : `Initial map · ${nodeCount} nodes`);
  return {
    summary,
    branchesAdded: counts.added,
    branchesRemoved: counts.removed,
    source,
    thumbSeed: `${next.title}::${nodeCount}`,
    nodeCount,
  };
}

export function pushRichVersion(
  mapId: string,
  snapshot: GraphNode,
  source: VersionSource,
  label?: string,
): RichVersion[] {
  const versions = loadVersions(mapId);
  const prev = versions[versions.length - 1]?.snapshot as GraphNode | undefined;
  const meta = buildMeta(snapshot, prev, source, label);
  const next: RichVersion = {
    id: `v-${Date.now().toString(36)}`,
    createdAt: Date.now(),
    label: label ?? `v${versions.length + 1}`,
    snapshot,
    meta,
  };
  const arr = [...versions, next];
  const trimmed = arr.length > MAX_VERSIONS ? arr.slice(arr.length - MAX_VERSIONS) : arr;
  saveVersions(mapId, trimmed);
  return trimmed;
}

export function getVersion(mapId: string, versionId: string): RichVersion | null {
  return loadVersions(mapId).find((v) => v.id === versionId) ?? null;
}

/** Deterministic tint from a version's thumbSeed, in the app palette. */
export function thumbTint(seed: string): { bg: string; ink: string } {
  let h = 5381;
  for (let i = 0; i < seed.length; i++) h = ((h << 5) + h + seed.charCodeAt(i)) >>> 0;
  const palette = [
    { bg: "hsl(45 82% 92%)", ink: "hsl(30 45% 30%)" }, // warm cream
    { bg: "hsl(160 55% 92%)", ink: "hsl(170 40% 28%)" }, // teal
    { bg: "hsl(200 70% 92%)", ink: "hsl(210 45% 30%)" }, // sky
    { bg: "hsl(20 78% 92%)", ink: "hsl(15 45% 30%)" }, // coral
    { bg: "hsl(90 55% 92%)", ink: "hsl(100 40% 28%)" }, // lime
  ];
  return palette[h % palette.length];
}
