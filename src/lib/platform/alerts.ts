/**
 * Alerting — deterministic rule engine + pluggable sinks.
 */
export type AlertSeverity = "info" | "warning" | "error" | "critical";

export type Alert = {
  id: string;
  code: string;
  severity: AlertSeverity;
  message: string;
  source: string;
  timestamp: string;
  tags?: Record<string, string>;
  data?: Record<string, unknown>;
};

type Sink = (alert: Alert) => Promise<void> | void;
const sinks: Sink[] = [];
const active = new Map<string, Alert>();

export function registerAlertSink(sink: Sink) {
  sinks.push(sink);
  return () => {
    const i = sinks.indexOf(sink);
    if (i >= 0) sinks.splice(i, 1);
  };
}

export async function fireAlert(
  input: Omit<Alert, "id" | "timestamp"> & { id?: string; timestamp?: string },
) {
  const alert: Alert = {
    id: input.id ?? `alert_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    timestamp: input.timestamp ?? new Date().toISOString(),
    ...input,
  };
  active.set(alert.code, alert);
  for (const s of sinks) {
    try {
      await s(alert);
    } catch {
      /* alert sink failures never break the caller */
    }
  }
  return alert;
}

export function resolveAlert(code: string) {
  active.delete(code);
}

export function listActiveAlerts(): Alert[] {
  return [...active.values()];
}

/** Standard alert codes for platform-wide consistency. */
export const ALERT_CODES = {
  ProviderFailure: "provider.failure",
  WorkflowFailure: "workflow.failure",
  DeadLetterGrowth: "workflow.dead_letter.growth",
  HighLatency: "perf.latency.high",
  HighErrorRate: "perf.error_rate.high",
  QueueBacklog: "queue.backlog",
  SecurityIncident: "security.incident",
  CostSpike: "cost.spike",
  StorageIssue: "storage.issue",
  CacheFailure: "cache.failure",
} as const;
