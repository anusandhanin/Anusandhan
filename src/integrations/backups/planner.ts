import type { BackupPlan, BackupPlanEntry, BackupResource } from "./types";

/**
 * Default backup plan. Managed backups on Lovable Cloud handle the database
 * layer; this planner exposes the plan for visibility and lets callers add
 * additional application-level backups (vector snapshots, config exports).
 */
const DEFAULTS: BackupPlanEntry[] = [
  {
    resource: "database",
    description: "Postgres logical snapshot",
    frequencyHours: 24,
    retentionDays: 7,
    supported: true,
    note: "Managed by Lovable Cloud infrastructure",
  },
  {
    resource: "storage",
    description: "Object inventory + metadata export",
    frequencyHours: 24,
    retentionDays: 30,
    supported: true,
  },
  {
    resource: "vector",
    description: "In-memory vector index export",
    frequencyHours: 12,
    retentionDays: 14,
    supported: true,
  },
  {
    resource: "config",
    description: "Runtime configuration snapshot",
    frequencyHours: 24,
    retentionDays: 30,
    supported: true,
  },
  {
    resource: "prompts",
    description: "Prompt registry export",
    frequencyHours: 24,
    retentionDays: 30,
    supported: true,
  },
  {
    resource: "feature-flags",
    description: "Feature flag definitions export",
    frequencyHours: 6,
    retentionDays: 30,
    supported: true,
  },
];

const overrides = new Map<BackupResource, Partial<BackupPlanEntry>>();

export function setPlanOverride(resource: BackupResource, patch: Partial<BackupPlanEntry>): void {
  overrides.set(resource, { ...(overrides.get(resource) ?? {}), ...patch });
}

export function clearPlanOverrides(): void {
  overrides.clear();
}

export function getBackupPlan(): BackupPlan {
  const entries = DEFAULTS.map((entry) => ({ ...entry, ...(overrides.get(entry.resource) ?? {}) }));
  return { generatedAt: new Date().toISOString(), entries };
}
