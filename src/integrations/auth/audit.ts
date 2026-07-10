/**
 * Auth/storage audit logging (Prompt 21.6).
 *
 * Thin wrapper that funnels security-relevant events into the P21.2
 * structured logger and an in-memory ring buffer for the admin dashboards.
 * Never accepts raw tokens — callers must mask before emitting.
 */

import { logger } from "@/integrations/logging/logger";

export type AuditAction =
  | "auth.login"
  | "auth.logout"
  | "auth.session.refresh"
  | "auth.permission.denied"
  | "auth.role.changed"
  | "profile.updated"
  | "storage.upload"
  | "storage.download"
  | "storage.delete"
  | "storage.access.denied"
  | (string & {});

export interface AuditEvent {
  id: string;
  timestamp: string;
  action: AuditAction;
  actorId?: string;
  targetId?: string;
  outcome: "success" | "failure" | "denied";
  metadata?: Record<string, unknown>;
}

const MAX = 500;
const buffer: AuditEvent[] = [];

export function recordAudit(input: Omit<AuditEvent, "id" | "timestamp">): AuditEvent {
  const evt: AuditEvent = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    ...input,
  };
  buffer.push(evt);
  if (buffer.length > MAX) buffer.splice(0, buffer.length - MAX);
  logger.info(`audit:${evt.action}`, {
    audit: {
      action: evt.action,
      outcome: evt.outcome,
      actorId: evt.actorId,
      targetId: evt.targetId,
      ...evt.metadata,
    },
  });
  return evt;
}

export function listAudit(filter?: { action?: AuditAction; actorId?: string; limit?: number }): AuditEvent[] {
  let out = buffer;
  if (filter?.action) out = out.filter((e) => e.action === filter.action);
  if (filter?.actorId) out = out.filter((e) => e.actorId === filter.actorId);
  return out.slice(-1 * (filter?.limit ?? 100)).reverse();
}

export function __resetAuditForTesting(): void {
  buffer.length = 0;
}
