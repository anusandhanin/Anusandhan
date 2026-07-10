/**
 * Admin platform server functions (P21.8).
 *
 * Admin-gated aggregators over the P21.1–P21.7 subsystems. Never returns
 * secret values, tokens, or signed URLs.
 */

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getAdminDashboard } from "@/integrations/admin/dashboard";
import { queryAudit, type AuditFilter } from "@/integrations/admin/audit";
import { getCostSummary } from "@/integrations/admin/costs";
import { exportAuditLog, exportObservability, type ExportFormat } from "@/integrations/admin/exports";
import { validateSecrets } from "@/integrations/secrets/validation";
import { getBackupPlan } from "@/integrations/backups/planner";
import { simulateRestore } from "@/integrations/backups/restore";
import { runAllCleanupJobs } from "@/integrations/maintenance/cleanup";
import { getMaintenanceDiagnostics } from "@/integrations/maintenance/diagnostics";

type Ctx = {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  userId: string;
};

async function ensureAdmin({ supabase, userId }: Ctx): Promise<void> {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Forbidden");
}

function serializeAudit<T extends { metadata?: Record<string, unknown> }>(
  events: T[],
): Array<Omit<T, "metadata"> & { metadata?: string }> {
  return events.map(({ metadata, ...rest }) => ({
    ...(rest as Omit<T, "metadata">),
    metadata: metadata ? JSON.stringify(metadata) : undefined,
  }));
}

export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context as Ctx);
    const snap = await getAdminDashboard();
    return {
      ...snap,
      audit: { ...snap.audit, events: serializeAudit(snap.audit.events) },
    };
  });

export const getAdminAuditEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: AuditFilter | undefined) => data ?? {})
  .handler(async ({ context, data }) => {
    await ensureAdmin(context as Ctx);
    const result = queryAudit(data);
    return { ...result, events: serializeAudit(result.events) };
  });

export const getAdminCosts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context as Ctx);
    return getCostSummary();
  });

export const getAdminSecretsDiagnostics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context as Ctx);
    return validateSecrets();
  });

export const getAdminBackupPlan = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context as Ctx);
    return getBackupPlan();
  });

export const simulateAdminRestore = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context as Ctx);
    return simulateRestore([]);
  });

export const runAdminCleanupJobs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context as Ctx);
    return runAllCleanupJobs();
  });

export const getAdminMaintenance = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context as Ctx);
    return getMaintenanceDiagnostics();
  });

export const exportAdminReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { kind: "audit" | "observability"; format?: ExportFormat }) => data)
  .handler(async ({ context, data }) => {
    await ensureAdmin(context as Ctx);
    if (data.kind === "audit") return exportAuditLog(data.format ?? "json");
    return exportObservability();
  });
