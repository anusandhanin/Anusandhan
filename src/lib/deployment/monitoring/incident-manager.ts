import { AlertManager } from "./alert-manager";

export interface IncidentEvent { at: string; kind: string; message: string; data?: unknown; }
export interface Incident {
  id: string;
  title: string;
  severity: "sev1" | "sev2" | "sev3";
  openedAt: string;
  closedAt?: string;
  timeline: IncidentEvent[];
  runbook?: string;
  logs: string[];
  traces: string[];
  snapshotUri?: string;
  rollbackRecommended: boolean;
  rootCause?: string;
}

export class IncidentManager {
  private incidents = new Map<string, Incident>();
  constructor(private alerts: AlertManager) {}
  async open(input: { title: string; severity: Incident["severity"]; runbook?: string; message: string; }): Promise<Incident> {
    const id = `inc_${Date.now().toString(36)}`;
    const inc: Incident = {
      id, title: input.title, severity: input.severity, openedAt: new Date().toISOString(),
      timeline: [{ at: new Date().toISOString(), kind: "opened", message: input.message }],
      runbook: input.runbook, logs: [], traces: [], rollbackRecommended: false,
    };
    this.incidents.set(id, inc);
    await this.alerts.fire({
      id, severity: input.severity === "sev1" ? "critical" : "warning",
      title: input.title, message: input.message,
      channels: input.severity === "sev1" ? ["slack","email","pagerduty"] : ["slack","email"],
    });
    return inc;
  }
  event(id: string, kind: string, message: string, data?: unknown) {
    this.incidents.get(id)?.timeline.push({ at: new Date().toISOString(), kind, message, data });
  }
  recommendRollback(id: string) { const i = this.incidents.get(id); if (i) i.rollbackRecommended = true; }
  setRootCause(id: string, cause: string) { const i = this.incidents.get(id); if (i) i.rootCause = cause; }
  close(id: string) { const i = this.incidents.get(id); if (i) i.closedAt = new Date().toISOString(); return i; }
  get(id: string) { return this.incidents.get(id); }
  list() { return [...this.incidents.values()]; }
}
