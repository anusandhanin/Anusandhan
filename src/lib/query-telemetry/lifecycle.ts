/**
 * Query Telemetry V3 — Query lifecycle timeline.
 * Derives an event stream from existing records + invalidations without
 * requiring collector modifications.
 */
import { getInvalidations, getRecords } from "./storage";

export type LifecycleEvent =
  | "requested"
  | "cache-lookup"
  | "network"
  | "success"
  | "error"
  | "invalidated"
  | "refetched";

export interface LifecycleEntry {
  at: number;
  event: LifecycleEvent;
  key: string;
  detail?: string;
}

export function computeLifecycle(key?: string): LifecycleEntry[] {
  const out: LifecycleEntry[] = [];
  const recs = getRecords();
  const seen = new Map<string, number>();

  for (const r of recs) {
    if (key && r.key !== key) continue;
    const priorCount = seen.get(r.key) ?? 0;
    seen.set(r.key, priorCount + 1);

    if (r.fromCache) {
      out.push({ at: r.startedAt, event: "cache-lookup", key: r.key, detail: `hit` });
      continue;
    }
    out.push({ at: r.startedAt, event: "requested", key: r.key });
    out.push({ at: r.startedAt, event: priorCount > 0 ? "refetched" : "network", key: r.key });
    if (r.finishedAt) {
      out.push({
        at: r.finishedAt,
        event: r.status === "error" ? "error" : "success",
        key: r.key,
        detail: r.durationMs ? `${r.durationMs.toFixed(0)}ms` : undefined,
      });
    }
  }

  for (const inv of getInvalidations()) {
    if (key && inv.key !== key) continue;
    out.push({
      at: inv.at,
      event: "invalidated",
      key: inv.key,
      detail: inv.source,
    });
  }

  return out.sort((a, b) => a.at - b.at);
}
