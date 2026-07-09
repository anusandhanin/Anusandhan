/**
 * Deployment validation — smoke tests, config verification, version compat.
 */
import { health } from "./health";
import { getConfig, validateConfig } from "./config";

export type DeploymentCheck = {
  name: string;
  ok: boolean;
  message?: string;
};

export async function verifyDeployment(): Promise<{
  ok: boolean;
  checks: DeploymentCheck[];
}> {
  const checks: DeploymentCheck[] = [];
  const cfg = getConfig();
  const cfgErrors = validateConfig(cfg);
  checks.push({
    name: "configuration",
    ok: cfgErrors.length === 0,
    message: cfgErrors.join("; ") || undefined,
  });
  const h = await health();
  checks.push({
    name: "health",
    ok: h.overall !== "down",
    message: `overall=${h.overall}`,
  });
  return { ok: checks.every((c) => c.ok), checks };
}

export type VersionRange = { min: string; max?: string };

function cmp(a: string, b: string) {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

export function isCompatible(current: string, range: VersionRange): boolean {
  if (cmp(current, range.min) < 0) return false;
  if (range.max && cmp(current, range.max) > 0) return false;
  return true;
}

export async function smokeTests(): Promise<DeploymentCheck[]> {
  const results: DeploymentCheck[] = [];
  const h = await health();
  results.push({ name: "smoke.health", ok: h.overall !== "down" });
  return results;
}
