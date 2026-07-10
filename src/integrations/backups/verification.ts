import type { BackupSnapshot } from "./types";

/**
 * Lightweight verification: confirm required metadata is present and the
 * snapshot has not been mutated in ways that would prevent restore.
 * Real cryptographic verification would happen in the storage adapter.
 */
export function verifySnapshot(snapshot: BackupSnapshot): { ok: boolean; note: string } {
  if (!snapshot.id) return { ok: false, note: "missing snapshot id" };
  if (!snapshot.createdAt) return { ok: false, note: "missing createdAt" };
  if (snapshot.status === "failed") return { ok: false, note: "snapshot marked failed" };
  if (typeof snapshot.sizeBytes === "number" && snapshot.sizeBytes <= 0) {
    return { ok: false, note: "empty payload" };
  }
  return { ok: true, note: "metadata verified" };
}

export function markVerified(snapshot: BackupSnapshot): BackupSnapshot {
  const result = verifySnapshot(snapshot);
  return {
    ...snapshot,
    status: result.ok ? "verified" : "failed",
    verifiedAt: new Date().toISOString(),
    verificationNote: result.note,
  };
}
