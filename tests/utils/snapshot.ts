/**
 * Deterministic in-memory snapshot store. No filesystem I/O — snapshots
 * live in-process so tests remain hermetic. Consumers can persist by
 * exporting the snapshot map to disk from CI if desired.
 */

const snapshots = new Map<string, string>();

export function matchSnapshot(name: string, value: unknown): void {
  const serialized = JSON.stringify(value, null, 2);
  const existing = snapshots.get(name);
  if (existing === undefined) {
    snapshots.set(name, serialized);
    return;
  }
  if (existing !== serialized) {
    throw new Error(
      `Snapshot mismatch for "${name}":\n--- expected ---\n${existing}\n--- actual ---\n${serialized}`,
    );
  }
}

export function seedSnapshot(name: string, value: unknown): void {
  snapshots.set(name, JSON.stringify(value, null, 2));
}

export function resetSnapshots(): void {
  snapshots.clear();
}

export function exportSnapshots(): Record<string, string> {
  return Object.fromEntries(snapshots);
}
