import type { AuditEntry } from "../types";

export class AuditLog {
  private entries: AuditEntry[] = [];
  record(entry: Omit<AuditEntry, "timestamp">) {
    const full: AuditEntry = { ...entry, timestamp: new Date().toISOString() };
    this.entries.push(full);
    return full;
  }
  list(filter?: Partial<AuditEntry>) {
    if (!filter) return [...this.entries];
    return this.entries.filter((e) => Object.entries(filter).every(([k, v]) => (e as unknown as Record<string, unknown>)[k] === v));
  }
  clear() { this.entries = []; }
}
