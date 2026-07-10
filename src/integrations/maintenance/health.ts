import { runAllHealthChecks } from "@/integrations/monitoring/health";
import type { AggregateHealth } from "@/integrations/monitoring/types";

/**
 * Wrapper that runs the observability health checks and computes a
 * boolean "ready" flag suitable for readiness gates.
 */
export async function getMaintenanceHealth(): Promise<{ ready: boolean; aggregate: AggregateHealth }> {
  const aggregate = await runAllHealthChecks();
  return { ready: aggregate.status !== "unavailable", aggregate };
}
