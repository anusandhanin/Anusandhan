import type { CheckResult, CheckStatus } from "../types";

export type HealthProbe = () => Promise<CheckResult> | CheckResult;

export interface HealthRegistry {
  database: HealthProbe;
  redis: HealthProbe;
  queue: HealthProbe;
  workers: HealthProbe;
  storage: HealthProbe;
  knowledgeGraph: HealthProbe;
  aiProviders: HealthProbe;
  monitoring: HealthProbe;
}

export async function runHealth(registry: Partial<HealthRegistry>): Promise<{
  status: CheckStatus;
  checks: CheckResult[];
}> {
  const entries = Object.entries(registry) as [keyof HealthRegistry, HealthProbe][];
  const checks = await Promise.all(entries.map(async ([key, fn]) => {
    const t0 = Date.now();
    try {
      const r = await fn();
      return { ...r, id: r.id ?? key, name: r.name ?? key, durationMs: r.durationMs ?? Date.now() - t0 };
    } catch (e) {
      return { id: key, name: key, status: "fail" as CheckStatus, durationMs: Date.now() - t0, message: (e as Error).message };
    }
  }));
  const status: CheckStatus = checks.some((c) => c.status === "fail") ? "fail" : checks.some((c) => c.status === "warn") ? "warn" : "pass";
  return { status, checks };
}
