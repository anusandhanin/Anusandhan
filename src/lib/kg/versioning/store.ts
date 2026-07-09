import type { KGEntity, Version } from "../types";
import { nowIso } from "../util";

export class VersionStore {
  private versions = new Map<string, Version<KGEntity>[]>();
  record(entity: KGEntity, actor: string, reason?: string) {
    const list = this.versions.get(entity.id) ?? [];
    list.push({ entityId: entity.id, version: entity.version, snapshot: structuredClone(entity), actor, createdAt: nowIso(), reason });
    this.versions.set(entity.id, list);
  }
  history(entityId: string) { return this.versions.get(entityId) ?? []; }
  rollback(entityId: string, toVersion: number): KGEntity | undefined {
    const list = this.versions.get(entityId);
    return list?.find((v) => v.version === toVersion)?.snapshot;
  }
  diff(entityId: string, from: number, to: number): Record<string, { from: unknown; to: unknown }> {
    const list = this.versions.get(entityId) ?? [];
    const a = list.find((v) => v.version === from)?.snapshot as unknown as Record<string, unknown> | undefined;
    const b = list.find((v) => v.version === to)?.snapshot as unknown as Record<string, unknown> | undefined;
    if (!a || !b) return {};
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    const out: Record<string, { from: unknown; to: unknown }> = {};
    for (const k of keys) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) out[k] = { from: a[k], to: b[k] };
    return out;
  }
}

export interface ApprovalRecord { entityId: string; approver: string; at: string; approved: boolean; note?: string; }
export class ApprovalWorkflow {
  private records: ApprovalRecord[] = [];
  submit(entityId: string, approver: string, approved: boolean, note?: string) {
    const r: ApprovalRecord = { entityId, approver, approved, note, at: nowIso() };
    this.records.push(r); return r;
  }
  latest(entityId: string) { return [...this.records].reverse().find((r) => r.entityId === entityId); }
  all() { return [...this.records]; }
}
