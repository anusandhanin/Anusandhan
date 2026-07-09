/**
 * Diagnostics snapshot API (Prompt 21.2).
 *
 * Combines health + metrics + telemetry into a single object consumed by
 * admin routes and the internal diagnostics page.
 */

import { getMetricsSnapshot } from "./metrics";
import { runAllHealthChecks } from "./health";
import type { AggregateHealth, MetricsSnapshot } from "./types";

export interface ObservabilitySnapshot {
  environment: string;
  generatedAt: string;
  health: AggregateHealth;
  metrics: MetricsSnapshot;
}

export async function getObservabilitySnapshot(): Promise<ObservabilitySnapshot> {
  const [health, metrics] = await Promise.all([
    runAllHealthChecks(),
    Promise.resolve(getMetricsSnapshot()),
  ]);
  return {
    environment: process.env.NODE_ENV ?? "development",
    generatedAt: new Date().toISOString(),
    health,
    metrics,
  };
}
