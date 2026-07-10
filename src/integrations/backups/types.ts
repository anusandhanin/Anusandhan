/**
 * Backup framework types (P21.8).
 *
 * Provider-agnostic descriptions of backup resources, plans, snapshots,
 * verification results, and retention policies. No I/O — just data shapes.
 */

export type BackupResource =
  | "database"
  | "storage"
  | "vector"
  | "config"
  | "prompts"
  | "feature-flags";

export type BackupStatus = "pending" | "running" | "succeeded" | "failed" | "verified";

export interface BackupPlanEntry {
  resource: BackupResource;
  description: string;
  /** Frequency in hours. */
  frequencyHours: number;
  /** Retention window in days. */
  retentionDays: number;
  supported: boolean;
  /** Free-form note explaining runtime limits, e.g. "managed by Lovable Cloud". */
  note?: string;
}

export interface BackupPlan {
  generatedAt: string;
  entries: BackupPlanEntry[];
}

export interface BackupSnapshot {
  id: string;
  resource: BackupResource;
  createdAt: string;
  status: BackupStatus;
  sizeBytes?: number;
  verifiedAt?: string;
  verificationNote?: string;
  retainedUntil: string;
}

export interface RestorePlan {
  snapshotIds: string[];
  order: BackupResource[];
  destructive: boolean;
  simulation: boolean;
  generatedAt: string;
}

export interface RestoreSimulationResult {
  ok: boolean;
  steps: Array<{ resource: BackupResource; ok: boolean; detail?: string }>;
  generatedAt: string;
}

export interface RetentionPolicy {
  resource: BackupResource;
  retentionDays: number;
}
