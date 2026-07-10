import { getObservabilitySnapshot } from "@/integrations/monitoring/diagnostics";
import { validateSecrets } from "@/integrations/secrets/validation";
import { getBackupPlan } from "@/integrations/backups/planner";
import { getMaintenanceDiagnostics } from "@/integrations/maintenance/diagnostics";
import { getCostSummary } from "./costs";
import { queryAudit } from "./audit";
import { pendingMigrations } from "@/integrations/maintenance/migrations";

/**
 * Unified admin dashboard aggregator (P21.8).
 *
 * Pulls together every subsystem from P21.1–P21.7 so the operational
 * console can render a single snapshot with one server-function call.
 */

export interface ReleaseReadiness {
  ready: boolean;
  reasons: string[];
}

export interface AdminDashboardSnapshot {
  generatedAt: string;
  observability: Awaited<ReturnType<typeof getObservabilitySnapshot>>;
  maintenance: Awaited<ReturnType<typeof getMaintenanceDiagnostics>>;
  secrets: ReturnType<typeof validateSecrets>;
  backups: ReturnType<typeof getBackupPlan>;
  costs: ReturnType<typeof getCostSummary>;
  audit: ReturnType<typeof queryAudit>;
  release: ReleaseReadiness;
}

export function computeReleaseReadiness(input: {
  secrets: ReturnType<typeof validateSecrets>;
  maintenance: Awaited<ReturnType<typeof getMaintenanceDiagnostics>>;
}): ReleaseReadiness {
  const reasons: string[] = [];
  if (!input.secrets.ok) {
    if (input.secrets.missingRequired.length) {
      reasons.push(`missing required secrets: ${input.secrets.missingRequired.join(", ")}`);
    }
    if (input.secrets.invalid.length) {
      reasons.push(`invalid secrets: ${input.secrets.invalid.join(", ")}`);
    }
  }
  if (input.maintenance.health.status === "unavailable") {
    reasons.push("one or more health checks are unavailable");
  }
  const pending = pendingMigrations();
  if (pending.length > 0) {
    reasons.push(`${pending.length} pending migration(s)`);
  }
  return { ready: reasons.length === 0, reasons };
}

export async function getAdminDashboard(): Promise<AdminDashboardSnapshot> {
  const [observability, maintenance] = await Promise.all([
    getObservabilitySnapshot(),
    getMaintenanceDiagnostics(),
  ]);
  const secrets = validateSecrets();
  const backups = getBackupPlan();
  const costs = getCostSummary();
  const audit = queryAudit({ limit: 50 });
  const release = computeReleaseReadiness({ secrets, maintenance });
  return {
    generatedAt: new Date().toISOString(),
    observability,
    maintenance,
    secrets,
    backups,
    costs,
    audit,
    release,
  };
}
