import type { AuditRecord } from "./types";

export class AuditLogger {
  private records: AuditRecord[] = [];

  log(record: Omit<AuditRecord, "id" | "timestamp"> & { timestamp?: string }): AuditRecord {
    const full: AuditRecord = {
      id: crypto.randomUUID(),
      timestamp: record.timestamp ?? new Date().toISOString(),
      ...record,
    };
    this.records.push(full);
    return full;
  }

  list(filter?: Partial<Pick<AuditRecord, "entityId" | "entityType" | "actor">>): AuditRecord[] {
    if (!filter) return [...this.records];
    return this.records.filter((r) =>
      Object.entries(filter).every(([k, v]) => (r as unknown as Record<string, unknown>)[k] === v),
    );
  }

  clear() {
    this.records = [];
  }
}
