/**
 * Audit explorer (P21.8).
 *
 * Thin query layer over the P21.6 auth audit buffer. Reuses existing
 * events; no new sink or storage is introduced.
 */

import { listAudit, type AuditEvent, type AuditAction } from "@/integrations/auth/audit";

export interface AuditFilter {
  actorId?: string;
  action?: AuditAction;
  subsystem?: string;
  outcome?: AuditEvent["outcome"];
  since?: string;
  until?: string;
  q?: string;
  limit?: number;
}

export interface AuditQueryResult {
  total: number;
  events: AuditEvent[];
  generatedAt: string;
}

function matches(evt: AuditEvent, filter: AuditFilter): boolean {
  if (filter.actorId && evt.actorId !== filter.actorId) return false;
  if (filter.action && evt.action !== filter.action) return false;
  if (filter.outcome && evt.outcome !== filter.outcome) return false;
  if (filter.subsystem) {
    const prefix = String(evt.action).split(".")[0];
    if (prefix !== filter.subsystem) return false;
  }
  const ts = new Date(evt.timestamp).getTime();
  if (filter.since && ts < new Date(filter.since).getTime()) return false;
  if (filter.until && ts > new Date(filter.until).getTime()) return false;
  if (filter.q) {
    const hay = JSON.stringify(evt).toLowerCase();
    if (!hay.includes(filter.q.toLowerCase())) return false;
  }
  return true;
}

export function queryAudit(filter: AuditFilter = {}): AuditQueryResult {
  const all = listAudit({ limit: 500 });
  const matched = all.filter((e) => matches(e, filter));
  const limit = filter.limit ?? 200;
  return {
    total: matched.length,
    events: matched.slice(-limit).reverse(),
    generatedAt: new Date().toISOString(),
  };
}
