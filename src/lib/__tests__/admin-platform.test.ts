import { describe, it, expect, beforeEach } from "bun:test";

import { getBackupPlan, setPlanOverride, clearPlanOverrides } from "@/integrations/backups/planner";
import { pruneExpired, isExpired } from "@/integrations/backups/retention";
import { verifySnapshot, markVerified } from "@/integrations/backups/verification";
import { planRestore, simulateRestore } from "@/integrations/backups/restore";
import type { BackupSnapshot } from "@/integrations/backups/types";

import {
  __resetSecretsForTesting,
  registerSecret,
  listRequirements,
} from "@/integrations/secrets/manager";
import { validateSecrets } from "@/integrations/secrets/validation";
import { recordRotation, lastRotation, __resetRotationsForTesting } from "@/integrations/secrets/rotation";

import {
  registerCleanupJob,
  runCleanupJob,
  runAllCleanupJobs,
  __resetCleanupForTesting,
} from "@/integrations/maintenance/cleanup";
import { registerMigration, pendingMigrations, __resetMigrationsForTesting } from "@/integrations/maintenance/migrations";

import { computeReleaseReadiness } from "@/integrations/admin/dashboard";
import { exportAuditLog, exportCsv, exportJson } from "@/integrations/admin/exports";
import { queryAudit } from "@/integrations/admin/audit";
import { recordAudit } from "@/integrations/auth/audit";

describe("P21.8 · backup planner", () => {
  beforeEach(() => clearPlanOverrides());

  it("exposes a plan for every backup resource", () => {
    const plan = getBackupPlan();
    const resources = plan.entries.map((e) => e.resource).sort();
    expect(resources).toEqual(["config", "database", "feature-flags", "prompts", "storage", "vector"]);
  });

  it("honors overrides without mutating defaults", () => {
    setPlanOverride("vector", { retentionDays: 42 });
    const plan = getBackupPlan();
    const vec = plan.entries.find((e) => e.resource === "vector")!;
    expect(vec.retentionDays).toBe(42);
  });
});

describe("P21.8 · retention & verification", () => {
  it("expires snapshots past retention", () => {
    const s: BackupSnapshot = {
      id: "s1",
      resource: "vector",
      createdAt: "2020-01-01T00:00:00Z",
      status: "succeeded",
      retainedUntil: "2020-01-02T00:00:00Z",
    };
    expect(isExpired(s)).toBe(true);
    const { retained, expired } = pruneExpired([s]);
    expect(retained.length).toBe(0);
    expect(expired.length).toBe(1);
  });

  it("marks verified snapshots and rejects failed ones", () => {
    const good: BackupSnapshot = {
      id: "g", resource: "config", createdAt: new Date().toISOString(),
      status: "succeeded", retainedUntil: new Date(Date.now() + 60_000).toISOString(),
    };
    expect(verifySnapshot(good).ok).toBe(true);
    expect(markVerified(good).status).toBe("verified");
    const bad = { ...good, status: "failed" as const };
    expect(verifySnapshot(bad).ok).toBe(false);
  });
});

describe("P21.8 · restore simulation", () => {
  it("orders restore steps by dependency", () => {
    const snaps: BackupSnapshot[] = [
      { id: "1", resource: "vector", createdAt: "x", status: "succeeded", retainedUntil: "y" },
      { id: "2", resource: "database", createdAt: "x", status: "succeeded", retainedUntil: "y" },
    ];
    const plan = planRestore(snaps);
    expect(plan.order[0]).toBe("database");
    expect(plan.destructive).toBe(false);
    const sim = simulateRestore(snaps);
    expect(sim.ok).toBe(true);
    expect(sim.steps.length).toBe(2);
  });
});

describe("P21.8 · secrets validator", () => {
  beforeEach(() => {
    __resetSecretsForTesting();
    __resetRotationsForTesting();
  });

  it("reports missing required env vars", () => {
    registerSecret({
      name: "TEST_ONLY_UNSET_SECRET_XYZ",
      category: "core",
      severity: "required",
      description: "test",
    });
    const diag = validateSecrets();
    expect(diag.missingRequired).toContain("TEST_ONLY_UNSET_SECRET_XYZ");
    expect(diag.ok).toBe(false);
  });

  it("never returns raw secret values", () => {
    const requirements = listRequirements();
    for (const req of requirements) {
      expect((req as unknown as Record<string, unknown>).value).toBeUndefined();
    }
  });

  it("records rotation history", () => {
    recordRotation({ name: "LOVABLE_API_KEY", rotatedAt: new Date().toISOString() });
    expect(lastRotation("LOVABLE_API_KEY")?.name).toBe("LOVABLE_API_KEY");
  });
});

describe("P21.8 · maintenance framework", () => {
  beforeEach(() => {
    __resetCleanupForTesting();
    __resetMigrationsForTesting();
  });

  it("runs registered cleanup jobs", async () => {
    registerCleanupJob("stale-cache", () => ({ ok: true, scanned: 10, reclaimed: 3 }));
    const result = await runCleanupJob("stale-cache");
    expect(result.ok).toBe(true);
    expect(result.scanned).toBe(10);
  });

  it("captures failures without throwing", async () => {
    registerCleanupJob("orphan-metadata", () => {
      throw new Error("boom");
    });
    const result = await runCleanupJob("orphan-metadata");
    expect(result.ok).toBe(false);
    expect(result.detail).toBe("boom");
  });

  it("reports pending migrations", () => {
    registerMigration({ id: "0001", description: "add table", status: "pending" });
    registerMigration({ id: "0002", description: "add index", status: "applied", appliedAt: "now" });
    expect(pendingMigrations().length).toBe(1);
  });

  it("runs all cleanup jobs in parallel", async () => {
    registerCleanupJob("stale-cache", () => ({ ok: true, scanned: 1, reclaimed: 0 }));
    registerCleanupJob("vector-consistency", () => ({ ok: true, scanned: 2, reclaimed: 0 }));
    const results = await runAllCleanupJobs();
    expect(results.length).toBe(2);
  });
});

describe("P21.8 · admin aggregation & exports", () => {
  it("computes release readiness blockers", () => {
    __resetMigrationsForTesting();
    registerMigration({ id: "0099", description: "pending", status: "pending" });
    const rr = computeReleaseReadiness({
      secrets: {
        generatedAt: "", ok: false, missingRequired: ["FOO"], missingRecommended: [],
        invalid: [], statuses: [],
      },
      maintenance: {
        generatedAt: "", ready: false, secretsOk: false, pendingMigrations: 1,
        migrations: [], cleanupHistory: [],
        health: { status: "unavailable", checks: [], generatedAt: "" },
      },
    });
    expect(rr.ready).toBe(false);
    expect(rr.reasons.length).toBeGreaterThan(0);
  });

  it("exports audit as json and csv", () => {
    recordAudit({ action: "auth.login", outcome: "success", actorId: "u1" });
    const jsonBundle = exportAuditLog("json");
    expect(jsonBundle.contentType).toBe("application/json");
    expect(jsonBundle.body).toContain("auth.login");
    const csvBundle = exportAuditLog("csv");
    expect(csvBundle.contentType).toBe("text/csv");
    expect(csvBundle.body).toContain("auth.login");
  });

  it("filters audit events by action and search", () => {
    recordAudit({ action: "auth.login", outcome: "success", actorId: "u1" });
    recordAudit({ action: "storage.upload", outcome: "success", actorId: "u2" });
    const login = queryAudit({ action: "auth.login" });
    expect(login.events.every((e) => e.action === "auth.login")).toBe(true);
    const q = queryAudit({ q: "u2" });
    expect(q.events.some((e) => e.actorId === "u2")).toBe(true);
  });

  it("produces json and csv export bundles", () => {
    const json = exportJson("cfg", { a: 1 });
    expect(json.body).toContain("\"a\": 1");
    const csv = exportCsv("rows", [{ a: 1, b: 2 }, { a: 3, b: 4 }]);
    expect(csv.body.split("\n").length).toBe(3);
  });
});
