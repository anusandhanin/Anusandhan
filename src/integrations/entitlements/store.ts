/**
 * In-memory usage store + snapshot cache (Prompt 21.5).
 *
 * Workers-safe. Callers can swap in a persistent store (e.g. Postgres
 * `usage_counters` table) by implementing `UsageStore`.
 */
import type { UsageStore, UserEntitlementSnapshot } from "./types";

const usage = new Map<string, number>();
const snapshotCache = new Map<string, UserEntitlementSnapshot>();
const SNAPSHOT_TTL_MS = 60_000;

function usageKey(userId: string, key: string, period: string) {
  return `${userId}|${key}|${period}`;
}

export const memoryUsageStore: UsageStore = {
  async get(userId, key, period) {
    return usage.get(usageKey(userId, key, period)) ?? 0;
  },
  async increment(userId, key, period, amount) {
    const k = usageKey(userId, key, period);
    const next = (usage.get(k) ?? 0) + amount;
    usage.set(k, next);
    return next;
  },
  async reset(userId, key, period) {
    usage.delete(usageKey(userId, key, period));
  },
};

export function getCachedSnapshot(userId: string): UserEntitlementSnapshot | undefined {
  const s = snapshotCache.get(userId);
  if (!s) return undefined;
  if (Date.now() - s.refreshedAt > SNAPSHOT_TTL_MS) {
    snapshotCache.delete(userId);
    return undefined;
  }
  return s;
}

export function cacheSnapshot(snapshot: UserEntitlementSnapshot) {
  snapshotCache.set(snapshot.userId, snapshot);
}

export function invalidateEntitlements(userId?: string) {
  if (userId) snapshotCache.delete(userId);
  else snapshotCache.clear();
}

export function __resetEntitlementsForTesting() {
  usage.clear();
  snapshotCache.clear();
}
