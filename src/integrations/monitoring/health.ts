/**
 * Health checks (Prompt 21.2).
 *
 * Lightweight checks only — never touch upstream APIs, never do work that
 * would show up in cost dashboards. Each check must return in <5ms.
 */

import type { AggregateHealth, HealthCheckResult, HealthStatus } from "./types";
import { logHealthCheck } from "@/integrations/logging/ai";

export type HealthCheck = () => HealthCheckResult | Promise<HealthCheckResult>;

const registry = new Map<string, HealthCheck>();

export function registerHealthCheck(name: string, check: HealthCheck): void {
  registry.set(name, check);
}

function combine(statuses: HealthStatus[]): HealthStatus {
  if (statuses.some((s) => s === "unavailable")) return "unavailable";
  if (statuses.some((s) => s === "degraded")) return "degraded";
  return "healthy";
}

async function runOne(name: string, check: HealthCheck): Promise<HealthCheckResult> {
  const start = Date.now();
  try {
    const result = await check();
    const latencyMs = Date.now() - start;
    const out: HealthCheckResult = { name, ...result, latencyMs };
    logHealthCheck(name, out.status, out.detail);
    return out;
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    logHealthCheck(name, "unavailable", detail);
    return { name, status: "unavailable", latencyMs: Date.now() - start, detail };
  }
}

export async function runAllHealthChecks(): Promise<AggregateHealth> {
  const results = await Promise.all(
    [...registry.entries()].map(([name, check]) => runOne(name, check)),
  );
  return {
    status: combine(results.map((r) => r.status)),
    checks: results,
    generatedAt: new Date().toISOString(),
  };
}

// ---- Built-in checks ---------------------------------------------------

registerHealthCheck("application", () => ({ name: "application", status: "healthy" }));

registerHealthCheck("environment", () => {
  const missing: string[] = [];
  if (!process.env.LOVABLE_API_KEY) missing.push("LOVABLE_API_KEY");
  if (missing.length === 0) return { name: "environment", status: "healthy" };
  return {
    name: "environment",
    status: "degraded",
    detail: `missing: ${missing.join(", ")}`,
  };
});

registerHealthCheck("ai-provider", () => {
  // Cheap check: only verify config presence. Real ping would blow budgets.
  return process.env.LOVABLE_API_KEY
    ? { name: "ai-provider", status: "healthy" }
    : { name: "ai-provider", status: "unavailable", detail: "no gateway key" };
});

registerHealthCheck("database", () => {
  const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  return url
    ? { name: "database", status: "healthy" }
    : { name: "database", status: "degraded", detail: "SUPABASE_URL not configured" };
});

registerHealthCheck("storage", () => {
  // Storage lives on the same Supabase instance in this stack.
  const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  return url
    ? { name: "storage", status: "healthy" }
    : { name: "storage", status: "degraded", detail: "storage endpoint unknown" };
});
