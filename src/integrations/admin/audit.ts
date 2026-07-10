/**
 * Audit explorer (P21.8).
 *
 * Thin query layer over the P21.6 auth audit buffer. Reuses existing
 * events; no new sink or storage is introduced.
 */

import { listAuditEvents, type AuditEvent } from "@/integrations/auth/audit";

export interface AuditFilter {
  userId?: string;
  action?: string;
  subsystem?: string;
  since?: string;
  until?: string;
  severity?: "info" | "warn" | "error";
  q?: string;
  limit?: number;
}

export interface AuditQueryResult {
  total: number;
  events: AuditEvent[];
  generatedAt: string;
}

function matches(evt: AuditEvent, filter: AuditFilter): boolean {
  if (filter.userId && evt.userId !== filter.userId) return false;
  if (filter.action && evt.action !== filter.action) return false;
  if (filter.subsystem && (evt as unknown as { subsystem?: string }).subsystem !== filter.subsystem) return false;
  if (filter.severity && (evt as unknown as { severity?: string }).severity !== filter.severity) return false;
  const ts = new Date(evt.createdAt).getTime();
  if (filter.since && ts < new Date(filter.since).getTime()) return false;
  if (filter.until && ts > new Date(filter.until).getTime()) return false;
  if (filter.q) {
    const hay = JSON.stringify(evt).toLowerCase();
    if (!hay.includes(filter.q.toLowerCase())) return false;
  }
  return true;
}

export function queryAudit(filter: AuditFilter = {}): AuditQueryResult {
  const all = listAuditEvents();
  const matched = all.filter((e) => matches(e, filter));
  const limit = filter.limit ?? 200;
  return {
    total: matched.length,
    events: matched.slice(-limit).reverse(),
    generatedAt: new Date().toISOString(),
  };
}
