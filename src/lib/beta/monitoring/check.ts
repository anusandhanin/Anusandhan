import type { Check, CheckContext, Finding } from "../types";
import { buildResult, finding, nowMs, skipped } from "../util";

export const monitoringCheck: Check = {
  id: "check.monitoring",
  name: "Monitoring Validation",
  category: "monitoring",
  gates: ["gate.monitoring"],
  async run(ctx: CheckContext) {
    if (!ctx.probes.monitoring) return skipped(this.id, this.name, this.category);
    const startedAt = nowMs();
    const m = await ctx.probes.monitoring();
    const findings: Finding[] = [];
    const require = (v: boolean, id: string, msg: string) =>
      !v && findings.push(finding(id, "medium", msg));
    require(m.openTelemetry, "mon.otel", "OpenTelemetry not configured");
    require(m.metrics, "mon.metrics", "Metrics missing");
    require(m.logs, "mon.logs", "Logs missing");
    require(m.traces, "mon.traces", "Traces missing");
    require(m.alerts, "mon.alerts", "Alerts missing");
    require(m.dashboards, "mon.dashboards", "Dashboards missing");
    require(m.errorReporting, "mon.errors", "Error reporting missing");
    require(m.healthEndpoint, "mon.health", "Health endpoint missing");
    require(m.heartbeat, "mon.heartbeat", "Heartbeat missing");
    require(m.pager, "mon.pager", "Pager alerts missing");
    require(m.slack, "mon.slack", "Slack alerts missing");
    return buildResult({ id: this.id, name: this.name, category: this.category, findings, gates: this.gates, startedAt });
  },
};
