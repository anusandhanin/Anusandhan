/**
 * Backups & disaster recovery interfaces + in-memory reference.
 */
export type SnapshotRef = {
  id: string;
  scope: string;
  created_at: string;
  size_bytes?: number;
  checksum?: string;
  incremental_of?: string;
  metadata?: Record<string, unknown>;
};

export interface BackupProvider {
  name: string;
  createSnapshot(scope: string, data: unknown): Promise<SnapshotRef>;
  createIncremental(scope: string, base_id: string, delta: unknown): Promise<SnapshotRef>;
  listSnapshots(scope?: string): Promise<SnapshotRef[]>;
  restore(id: string): Promise<unknown>;
  verify(id: string): Promise<boolean>;
  applyRetention(policy: { keep_last: number; max_age_days: number }): Promise<number>;
}

export class InMemoryBackupProvider implements BackupProvider {
  readonly name = "memory";
  private snaps = new Map<string, { ref: SnapshotRef; data: unknown }>();

  async createSnapshot(scope: string, data: unknown) {
    const ref: SnapshotRef = {
      id: `snap_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      scope,
      created_at: new Date().toISOString(),
      size_bytes: JSON.stringify(data ?? null).length,
    };
    this.snaps.set(ref.id, { ref, data });
    return ref;
  }
  async createIncremental(scope: string, base_id: string, delta: unknown) {
    const ref = await this.createSnapshot(scope, delta);
    ref.incremental_of = base_id;
    this.snaps.set(ref.id, { ref, data: delta });
    return ref;
  }
  async listSnapshots(scope?: string) {
    return [...this.snaps.values()]
      .map((s) => s.ref)
      .filter((r) => !scope || r.scope === scope);
  }
  async restore(id: string) {
    return this.snaps.get(id)?.data;
  }
  async verify(id: string) {
    return this.snaps.has(id);
  }
  async applyRetention(policy: { keep_last: number; max_age_days: number }) {
    const cutoff = Date.now() - policy.max_age_days * 24 * 60 * 60 * 1000;
    const grouped = new Map<string, { ref: SnapshotRef; data: unknown }[]>();
    for (const s of this.snaps.values()) {
      const arr = grouped.get(s.ref.scope) ?? [];
      arr.push(s);
      grouped.set(s.ref.scope, arr);
    }
    let removed = 0;
    for (const arr of grouped.values()) {
      arr.sort((a, b) => (a.ref.created_at < b.ref.created_at ? 1 : -1));
      const keep = arr.slice(0, policy.keep_last);
      for (const s of arr) {
        const olderThanCutoff = Date.parse(s.ref.created_at) < cutoff;
        if (!keep.includes(s) && olderThanCutoff) {
          this.snaps.delete(s.ref.id);
          removed++;
        }
      }
    }
    return removed;
  }
}

export const backupProvider: BackupProvider = new InMemoryBackupProvider();
