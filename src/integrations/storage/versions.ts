/**
 * Object version tracking (Prompt 21.6).
 *
 * In-memory version history keyed by objectId. `recordVersion` skips writes
 * when metadata is unchanged, per the "no duplicate unchanged metadata" rule.
 */

import type { ObjectMetadata, ObjectVersion, StorageObject } from "./types";
import { StorageError } from "./types";
import { diffMetadata, isMetadataChanged } from "./metadata";

const versions = new Map<string, ObjectVersion[]>();

export function recordVersion(prev: StorageObject | null, next: StorageObject): ObjectVersion | null {
  if (prev && !isMetadataChanged(prev.metadata, next.metadata)) return null;
  const list = versions.get(next.id) ?? [];
  const version = list.length + 1;
  next.metadata.version = version;
  const entry: ObjectVersion = {
    objectId: next.id,
    version,
    createdAt: new Date().toISOString(),
    size: next.metadata.size,
    sha256: next.metadata.sha256,
    metadataDiff: prev ? diffMetadata(prev.metadata, next.metadata) : undefined,
  };
  list.push(entry);
  versions.set(next.id, list);
  return entry;
}

export function listVersions(objectId: string): ObjectVersion[] {
  return [...(versions.get(objectId) ?? [])];
}

export function getVersion(objectId: string, version: number): ObjectVersion {
  const v = versions.get(objectId)?.find((x) => x.version === version);
  if (!v) throw new StorageError("not_found", `version ${version} not found`);
  return v;
}

export function restoreVersion(objectId: string, version: number, current: ObjectMetadata): ObjectMetadata {
  const v = getVersion(objectId, version);
  return {
    ...current,
    size: v.size,
    sha256: v.sha256,
    version: (versions.get(objectId)?.length ?? 0) + 1,
    updatedAt: new Date().toISOString(),
  };
}

export function versionStats(): { objects: number; totalVersions: number } {
  let total = 0;
  for (const v of versions.values()) total += v.length;
  return { objects: versions.size, totalVersions: total };
}

export function __resetVersionsForTesting(): void {
  versions.clear();
}
