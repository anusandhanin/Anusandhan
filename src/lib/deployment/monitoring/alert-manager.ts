export type AlertChannel = "slack" | "email" | "pagerduty";
export interface Alert {
  id: string;
  severity: "info" | "warning" | "critical";
  title: string;
  message: string;
  channels: AlertChannel[];
  createdAt: string;
  meta?: Record<string, unknown>;
}

export type AlertSink = (alert: Alert) => Promise<void> | void;

export class AlertManager {
  private sinks = new Map<AlertChannel, AlertSink>();
  private history: Alert[] = [];
  register(channel: AlertChannel, sink: AlertSink) { this.sinks.set(channel, sink); }
  async fire(alert: Omit<Alert, "createdAt">) {
    const full: Alert = { ...alert, createdAt: new Date().toISOString() };
    this.history.push(full);
    for (const ch of alert.channels) {
      const sink = this.sinks.get(ch);
      if (sink) await sink(full);
    }
    return full;
  }
  recent(limit = 100) { return this.history.slice(-limit); }
}
