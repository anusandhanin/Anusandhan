/**
 * Object store (Prompt 21.6).
 *
 * Provider-agnostic wrapper over a signed-URL storage adapter. Metadata,
 * versions, and lifecycle live in this in-memory registry so admin
 * diagnostics have real numbers to display; the raw bytes stay in the
 * underlying provider (or the memory adapter for tests).
 */

import type {
  ObjectMetadata,
  StorageObject,
  UploadInput,
} from "./types";
import { StorageError } from "./types";
import { computeExpiresAt } from "./lifecycle";
import { recordVersion, versionStats } from "./versions";
import { recordAudit } from "@/integrations/auth/audit";

const objects = new Map<string, StorageObject>();
const stats = { uploads: 0, downloads: 0, deletes: 0, uploadDurationMs: [] as number[], downloadDurationMs: [] as number[] };

function objectKey(bucket: string, key: string): string {
  return `${bucket}::${key}`;
}

export function registerUpload(input: UploadInput, actorId?: string): StorageObject {
  const started = Date.now();
  const id = objectKey(input.bucket, input.key);
  const existing = objects.get(id) ?? null;
  const nowIso = new Date().toISOString();
  const meta: ObjectMetadata = {
    ownerId: input.ownerId,
    createdAt: existing?.metadata.createdAt ?? nowIso,
    updatedAt: nowIso,
    mimeType: input.mimeType,
    size: input.size,
    sha256: input.sha256,
    version: existing?.metadata.version ?? 0,
    kind: input.kind,
    lifecycle: input.lifecycle ?? "permanent",
    expiresAt: computeExpiresAt(input.lifecycle ?? "permanent"),
    custom: input.custom,
  };
  const next: StorageObject = { id, bucket: input.bucket, key: input.key, metadata: meta };
  recordVersion(existing, next);
  objects.set(id, next);
  stats.uploads += 1;
  push(stats.uploadDurationMs, Date.now() - started);
  recordAudit({
    action: "storage.upload",
    actorId,
    targetId: id,
    outcome: "success",
    metadata: { kind: input.kind, size: input.size, version: next.metadata.version },
  });
  return next;
}

export function getObject(bucket: string, key: string): StorageObject {
  const o = objects.get(objectKey(bucket, key));
  if (!o || o.deletedAt) throw new StorageError("not_found");
  return o;
}

export function tryGetObject(bucket: string, key: string): StorageObject | null {
  const o = objects.get(objectKey(bucket, key));
  return o && !o.deletedAt ? o : null;
}

export function noteDownload(bucket: string, key: string, actorId?: string, durationMs = 0): void {
  const o = tryGetObject(bucket, key);
  if (!o) return;
  stats.downloads += 1;
  push(stats.downloadDurationMs, durationMs);
  recordAudit({ action: "storage.download", actorId, targetId: o.id, outcome: "success" });
}

export function softDelete(bucket: string, key: string, actorId?: string): void {
  const o = objects.get(objectKey(bucket, key));
  if (!o) throw new StorageError("not_found");
  o.deletedAt = new Date().toISOString();
  o.metadata.lifecycle = "deleted";
  o.metadata.expiresAt = computeExpiresAt("deleted");
  stats.deletes += 1;
  recordAudit({ action: "storage.delete", actorId, targetId: o.id, outcome: "success" });
}

export function copyObject(from: { bucket: string; key: string }, to: { bucket: string; key: string }, actorId?: string): StorageObject {
  const src = getObject(from.bucket, from.key);
  return registerUpload(
    {
      bucket: to.bucket,
      key: to.key,
      ownerId: src.metadata.ownerId,
      mimeType: src.metadata.mimeType,
      size: src.metadata.size,
      kind: src.metadata.kind,
      sha256: src.metadata.sha256,
      lifecycle: src.metadata.lifecycle,
      custom: src.metadata.custom,
    },
    actorId,
  );
}

export function moveObject(from: { bucket: string; key: string }, to: { bucket: string; key: string }, actorId?: string): StorageObject {
  const copied = copyObject(from, to, actorId);
  softDelete(from.bucket, from.key, actorId);
  return copied;
}

export function listObjects(filter?: { ownerId?: string; kind?: string; lifecycle?: string }): StorageObject[] {
  return [...objects.values()].filter((o) => {
    if (o.deletedAt && filter?.lifecycle !== "deleted") return false;
    if (filter?.ownerId && o.metadata.ownerId !== filter.ownerId) return false;
    if (filter?.kind && o.metadata.kind !== filter.kind) return false;
    if (filter?.lifecycle && o.metadata.lifecycle !== filter.lifecycle) return false;
    return true;
  });
}

function push(buf: number[], v: number, cap = 200) {
  buf.push(v);
  if (buf.length > cap) buf.splice(0, buf.length - cap);
}

function latencyStats(buf: number[]) {
  if (buf.length === 0) return { count: 0, avg: 0, p95: 0 };
  const sorted = [...buf].sort((a, b) => a - b);
  const sum = buf.reduce((a, b) => a + b, 0);
  return {
    count: buf.length,
    avg: Math.round(sum / buf.length),
    p95: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0,
  };
}

export function getStorageStats() {
  const all = [...objects.values()];
  const bytes = all.reduce((n, o) => n + (o.deletedAt ? 0 : o.metadata.size), 0);
  const byKind: Record<string, number> = {};
  for (const o of all) if (!o.deletedAt) byKind[o.metadata.kind] = (byKind[o.metadata.kind] ?? 0) + 1;
  return {
    counts: { total: all.length, active: all.filter((o) => !o.deletedAt).length },
    bytes,
    byKind,
    uploads: stats.uploads,
    downloads: stats.downloads,
    deletes: stats.deletes,
    uploadLatency: latencyStats(stats.uploadDurationMs),
    downloadLatency: latencyStats(stats.downloadDurationMs),
    versions: versionStats(),
  };
}

export function __resetObjectsForTesting(): void {
  objects.clear();
  stats.uploads = 0;
  stats.downloads = 0;
  stats.deletes = 0;
  stats.uploadDurationMs.length = 0;
  stats.downloadDurationMs.length = 0;
}
