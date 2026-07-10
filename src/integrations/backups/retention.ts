import type { BackupSnapshot, RetentionPolicy } from "./types";
import { getBackupPlan } from "./planner";

export function getRetentionPolicies(): RetentionPolicy[] {
  return getBackupPlan().entries.map((e) => ({
    resource: e.resource,
    retentionDays: e.retentionDays,
  }));
}

export function isExpired(snapshot: BackupSnapshot, now: Date = new Date()): boolean {
  return new Date(snapshot.retainedUntil).getTime() < now.getTime();
}

export function pruneExpired(
  snapshots: BackupSnapshot[],
  now: Date = new Date(),
): { retained: BackupSnapshot[]; expired: BackupSnapshot[] } {
  const retained: BackupSnapshot[] = [];
  const expired: BackupSnapshot[] = [];
  for (const s of snapshots) {
    if (isExpired(s, now)) expired.push(s);
    else retained.push(s);
  }
  return { retained, expired };
}
