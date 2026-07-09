/**
 * Audit log — append-only structured trail.
 */
export type AuditCategory =
  | "authentication"
  | "authorization"
  | "workflow_execution"
  | "evaluation_decision"
  | "knowledge_graph_mutation"
  | "administrative_action"
  | "provider_switch"
  | "configuration_change"
  | "security_incident"
  | (string & {});

export type AuditEntry = {
  id: string;
  category: AuditCategory;
  actor?: string;
  resource?: string;
  action: string;
  outcome: "success" | "failure" | "denied";
  timestamp: string;
  correlation_id?: string;
  data?: Record<string, unknown>;
};

const log: AuditEntry[] = [];
type Sink = (entry: AuditEntry) => Promise<void> | void;
const sinks: Sink[] = [];

export function registerAuditSink(sink: Sink) {
  sinks.push(sink);
  return () => {
    const i = sinks.indexOf(sink);
    if (i >= 0) sinks.splice(i, 1);
  };
}

export async function audit(
  entry: Omit<AuditEntry, "id" | "timestamp"> & { id?: string; timestamp?: string },
) {
  const e: AuditEntry = {
    id: entry.id ?? `aud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    timestamp: entry.timestamp ?? new Date().toISOString(),
    ...entry,
  };
  log.push(Object.freeze(e));
  for (const s of sinks) {
    try {
      await s(e);
    } catch {
      /* audit sink failures never break caller */
    }
  }
  return e;
}

export function listAudit(filter?: {
  category?: AuditCategory;
  actor?: string;
  from?: string;
  to?: string;
}): AuditEntry[] {
  return log.filter((e) => {
    if (filter?.category && e.category !== filter.category) return false;
    if (filter?.actor && e.actor !== filter.actor) return false;
    if (filter?.from && e.timestamp < filter.from) return false;
    if (filter?.to && e.timestamp > filter.to) return false;
    return true;
  });
}
