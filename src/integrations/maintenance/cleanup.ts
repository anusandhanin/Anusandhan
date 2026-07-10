/**
 * Maintenance cleanup jobs (P21.8).
 *
 * Workers-safe, in-memory hooks. Real cleanup is performed by the
 * subsystem that owns the data (jobs, cache, storage, vector). This
 * module coordinates registration and dispatch.
 */

export type CleanupJobId =
  | "stale-cache"
  | "orphan-metadata"
  | "storage-consistency"
  | "vector-consistency"
  | "usage-counters";

export interface CleanupResult {
  id: CleanupJobId;
  ok: boolean;
  scanned: number;
  reclaimed: number;
  detail?: string;
  ranAt: string;
}

export type CleanupHandler = () => Promise<Omit<CleanupResult, "id" | "ranAt">> | Omit<CleanupResult, "id" | "ranAt">;

const handlers = new Map<CleanupJobId, CleanupHandler>();
const history: CleanupResult[] = [];
const MAX_HISTORY = 100;

export function registerCleanupJob(id: CleanupJobId, handler: CleanupHandler): void {
  handlers.set(id, handler);
}

export async function runCleanupJob(id: CleanupJobId): Promise<CleanupResult> {
  const handler = handlers.get(id);
  const ranAt = new Date().toISOString();
  if (!handler) {
    const result: CleanupResult = { id, ok: false, scanned: 0, reclaimed: 0, detail: "no handler registered", ranAt };
    pushHistory(result);
    return result;
  }
  try {
    const out = await handler();
    const result: CleanupResult = { id, ranAt, ...out };
    pushHistory(result);
    return result;
  } catch (err) {
    const result: CleanupResult = {
      id,
      ok: false,
      scanned: 0,
      reclaimed: 0,
      detail: err instanceof Error ? err.message : String(err),
      ranAt,
    };
    pushHistory(result);
    return result;
  }
}

export async function runAllCleanupJobs(): Promise<CleanupResult[]> {
  const ids = [...handlers.keys()];
  return Promise.all(ids.map((id) => runCleanupJob(id)));
}

export function listCleanupHistory(): CleanupResult[] {
  return [...history];
}

function pushHistory(result: CleanupResult): void {
  history.push(result);
  if (history.length > MAX_HISTORY) history.splice(0, history.length - MAX_HISTORY);
}

export function __resetCleanupForTesting(): void {
  handlers.clear();
  history.length = 0;
}

// Default no-op handlers so admin dashboards always have something to show.
registerCleanupJob("stale-cache", () => ({ ok: true, scanned: 0, reclaimed: 0, detail: "no adapter" }));
registerCleanupJob("orphan-metadata", () => ({ ok: true, scanned: 0, reclaimed: 0, detail: "no adapter" }));
registerCleanupJob("storage-consistency", () => ({ ok: true, scanned: 0, reclaimed: 0, detail: "no adapter" }));
registerCleanupJob("vector-consistency", () => ({ ok: true, scanned: 0, reclaimed: 0, detail: "no adapter" }));
registerCleanupJob("usage-counters", () => ({ ok: true, scanned: 0, reclaimed: 0, detail: "no adapter" }));
