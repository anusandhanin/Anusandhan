import type { Probe } from "../types";
import { runProbes } from "../validation/runner";

export const REQUIRED_DASHBOARDS = [
  "latency","cost","providerHealth","errors","workflowSuccess","queueDepth",
  "knowledgeGraph","evaluation","studentOutcomes","infrastructure","alerts","tracing",
] as const;

export interface MonitoringStatus {
  dashboards: Record<string, boolean>;
  alertsConfigured: boolean;
  tracingEnabled: boolean;
}

export function monitoringProbes(s: MonitoringStatus): Probe[] {
  const probes: Probe[] = REQUIRED_DASHBOARDS.map((d) => ({
    id: `dash.${d}`, name: `Dashboard: ${d}`,
    run: () => ({ id: `dash.${d}`, name: d, status: s.dashboards[d] ? "pass" as const : "fail" as const, durationMs: 0 }),
  }));
  probes.push(
    { id: "mon.alerts", name: "Alerts", run: () => ({ id: "mon.alerts", name: "Alerts", status: s.alertsConfigured ? "pass" : "fail", durationMs: 0 }) },
    { id: "mon.tracing", name: "Tracing", run: () => ({ id: "mon.tracing", name: "Tracing", status: s.tracingEnabled ? "pass" : "warn", durationMs: 0 }) },
  );
  return probes;
}
export const validateMonitoring = (s: MonitoringStatus) => runProbes("monitoring", monitoringProbes(s));
