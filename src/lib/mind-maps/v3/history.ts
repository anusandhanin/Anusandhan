/**
 * Mind Maps V3 — time machine (version history).
 *
 * Immutable snapshot log for a single map. Small, storage-friendly
 * (last N snapshots kept), with utilities to replay branch additions
 * as an animated timeline.
 *
 * Persistence is the caller's job — we just return the next `versions`
 * array to store alongside the map.
 */
import type { MapVersion } from "./types";

const MAX_VERSIONS = 24;

export function pushVersion(
  versions: MapVersion[] | undefined,
  snapshot: unknown,
  label?: string,
): MapVersion[] {
  const next: MapVersion = {
    id: `v-${Date.now().toString(36)}`,
    createdAt: Date.now(),
    label: label ?? `v${(versions?.length ?? 0) + 1}`,
    snapshot,
  };
  const arr = [...(versions ?? []), next];
  return arr.length > MAX_VERSIONS ? arr.slice(arr.length - MAX_VERSIONS) : arr;
}

export function diffCounts(a: unknown, b: unknown): { added: number; removed: number } {
  const ids = (x: unknown): Set<string> => {
    const out = new Set<string>();
    const walk = (n: any) => { if (n && typeof n === "object") { if (typeof n.id === "string") out.add(n.id); (n.children ?? []).forEach(walk); } };
    walk(x);
    return out;
  };
  const A = ids(a), B = ids(b);
  let added = 0, removed = 0;
  B.forEach((id) => { if (!A.has(id)) added++; });
  A.forEach((id) => { if (!B.has(id)) removed++; });
  return { added, removed };
}
