import type {
  BackupResource,
  BackupSnapshot,
  RestorePlan,
  RestoreSimulationResult,
} from "./types";
import { verifySnapshot } from "./verification";

/**
 * Dependency order for restore. Data layer first, then vectors and
 * configuration, then feature flags & prompts (which depend on config).
 */
const RESTORE_ORDER: BackupResource[] = [
  "database",
  "storage",
  "config",
  "vector",
  "prompts",
  "feature-flags",
];

export function planRestore(snapshots: BackupSnapshot[]): RestorePlan {
  const present = new Set(snapshots.map((s) => s.resource));
  return {
    snapshotIds: snapshots.map((s) => s.id),
    order: RESTORE_ORDER.filter((r) => present.has(r)),
    destructive: false,
    simulation: true,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Simulate the restore. Always non-destructive — it verifies each snapshot
 * and asserts ordering. Real destructive restores must be performed by an
 * operator through the platform tools.
 */
export function simulateRestore(snapshots: BackupSnapshot[]): RestoreSimulationResult {
  const plan = planRestore(snapshots);
  const byResource = new Map<BackupResource, BackupSnapshot>();
  for (const s of snapshots) byResource.set(s.resource, s);
  const steps = plan.order.map((resource) => {
    const snap = byResource.get(resource)!;
    const result = verifySnapshot(snap);
    return { resource, ok: result.ok, detail: result.note };
  });
  return {
    ok: steps.every((s) => s.ok),
    steps,
    generatedAt: new Date().toISOString(),
  };
}
