/**
 * Object metadata helpers (Prompt 21.6).
 */

import type { ObjectMetadata } from "./types";

export function diffMetadata(
  prev: ObjectMetadata,
  next: ObjectMetadata,
): Record<string, { from?: unknown; to?: unknown }> {
  const diff: Record<string, { from?: unknown; to?: unknown }> = {};
  const keys = new Set<string>([...Object.keys(prev), ...Object.keys(next)]);
  for (const k of keys) {
    if (k === "updatedAt") continue;
    const a = (prev as unknown as Record<string, unknown>)[k];
    const b = (next as unknown as Record<string, unknown>)[k];
    if (JSON.stringify(a) !== JSON.stringify(b)) diff[k] = { from: a, to: b };
  }
  return diff;
}

export function isMetadataChanged(prev: ObjectMetadata, next: ObjectMetadata): boolean {
  return Object.keys(diffMetadata(prev, next)).length > 0;
}
