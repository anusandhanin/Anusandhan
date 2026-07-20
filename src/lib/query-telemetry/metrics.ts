/**
 * Aggregations, DB-cost scoring, and heatmap rankings.
 * All pure functions over the current record buffer.
 */
import { getInvalidations, getRecords, getVisitedRoutes } from "./storage";
import type { CostBand, QueryAggregate, TelemetryRecord } from "./types";

/**
 * Internal DB-cost heuristic. NOT a real Supabase billing figure —
 * it ranks queries against each other so we can pick optimization targets.
 *   score = rows × kb × duration(ms) × (retries + 1)
 */
export function computeDbCost(rec: TelemetryRecord): number {
  const rows = rec.payload?.rows ?? 0;
  const kb = rec.payload?.kb ?? 0;
  const dur = rec.durationMs ?? 0;
  const retryMult = (rec.retries ?? 0) + 1;
  return Math.round(Math.max(1, rows) * Math.max(0.1, kb) * Math.max(1, dur) * retryMult);
}

export function bandForCost(cost: number): CostBand {
  if (cost < 500) return "very-low";
  if (cost < 5_000) return "low";
  if (cost < 50_000) return "medium";
  if (cost < 500_000) return "high";
  return "very-high";
}

export function aggregateByKey(): QueryAggregate[] {
  const map = new Map<string, QueryAggregate>();
  for (const r of getRecords()) {
    let agg = map.get(r.key);
    if (!agg) {
      agg = {
        key: r.key,
        feature: r.owner.feature,
        totalCalls: 0,
        network: 0,
        cacheHits: 0,
        retries: 0,
        totalDurationMs: 0,
        avgDurationMs: 0,
        maxDurationMs: 0,
        totalBytes: 0,
        avgBytes: 0,
        totalRows: 0,
        dbCost: 0,
        owners: new Set(),
        hooks: new Set(),
        routes: new Set(),
        refetches: 0,
        invalidations: 0,
        errors: 0,
      };
      map.set(r.key, agg);
    }
    agg.totalCalls++;
    if (r.networkRequest) agg.network++;
    if (r.fromCache) agg.cacheHits++;
    agg.retries += r.retries;
    if (r.durationMs) {
      agg.totalDurationMs += r.durationMs;
      if (r.durationMs > agg.maxDurationMs) agg.maxDurationMs = r.durationMs;
    }
    if (r.payload) {
      agg.totalBytes += r.payload.bytes;
      agg.totalRows += r.payload.rows;
    }
    agg.dbCost += r.dbCost ?? 0;
    if (r.owner.component) agg.owners.add(r.owner.component);
    if (r.owner.hook) agg.hooks.add(r.owner.hook);
    agg.routes.add(r.owner.route);
    if (r.status === "error") agg.errors++;
    if (r.invalidatedBy) agg.invalidations++;
  }
  // Refetch counts from invalidation stream
  const invByKey = new Map<string, number>();
  for (const e of getInvalidations()) invByKey.set(e.key, (invByKey.get(e.key) ?? 0) + 1);
  for (const agg of map.values()) {
    agg.avgDurationMs = agg.network ? agg.totalDurationMs / agg.network : 0;
    agg.avgBytes = agg.network ? agg.totalBytes / agg.network : 0;
    agg.refetches = Math.max(0, agg.network - 1);
    agg.invalidations = invByKey.get(agg.key) ?? agg.invalidations;
  }
  return Array.from(map.values());
}

export interface HeatMap {
  slowest: QueryAggregate[];
  largestPayload: QueryAggregate[];
  mostRows: QueryAggregate[];
  costliest: QueryAggregate[];
  mostDuplicateOwners: QueryAggregate[];
  mostInvalidations: QueryAggregate[];
  mostRefetches: QueryAggregate[];
  mostCacheMisses: QueryAggregate[];
}

export function computeHeatMap(limit = 10): HeatMap {
  const all = aggregateByKey();
  const take = (arr: QueryAggregate[]) => arr.slice(0, limit);
  return {
    slowest: take([...all].sort((a, b) => b.avgDurationMs - a.avgDurationMs)),
    largestPayload: take([...all].sort((a, b) => b.avgBytes - a.avgBytes)),
    mostRows: take([...all].sort((a, b) => b.totalRows - a.totalRows)),
    costliest: take([...all].sort((a, b) => b.dbCost - a.dbCost)),
    mostDuplicateOwners: take([...all].filter((a) => a.owners.size > 1).sort((a, b) => b.owners.size - a.owners.size)),
    mostInvalidations: take([...all].sort((a, b) => b.invalidations - a.invalidations)),
    mostRefetches: take([...all].sort((a, b) => b.refetches - a.refetches)),
    mostCacheMisses: take([...all].sort((a, b) => b.network - a.network)),
  };
}

export interface OverviewMetrics {
  totalQueries: number;
  networkRequests: number;
  cacheHits: number;
  cacheHitRate: number;
  totalBytes: number;
  avgBytes: number;
  avgDurationMs: number;
  estimatedDbCost: number;
  duplicateQueries: number;
  duplicateOwners: number;
}

export function computeOverview(): OverviewMetrics {
  const recs = getRecords();
  let net = 0,
    hits = 0,
    bytes = 0,
    dur = 0,
    cost = 0,
    durSamples = 0;
  for (const r of recs) {
    if (r.networkRequest) net++;
    if (r.fromCache) hits++;
    if (r.payload) bytes += r.payload.bytes;
    if (r.durationMs) {
      dur += r.durationMs;
      durSamples++;
    }
    cost += r.dbCost ?? 0;
  }
  const agg = aggregateByKey();
  const dupQueries = agg.filter((a) => a.totalCalls > 1).length;
  const dupOwners = agg.filter((a) => a.owners.size > 1).length;
  return {
    totalQueries: recs.length,
    networkRequests: net,
    cacheHits: hits,
    cacheHitRate: net + hits === 0 ? 0 : hits / (net + hits),
    totalBytes: bytes,
    avgBytes: net ? bytes / net : 0,
    avgDurationMs: durSamples ? dur / durSamples : 0,
    estimatedDbCost: cost,
    duplicateQueries: dupQueries,
    duplicateOwners: dupOwners,
  };
}

export interface RouteSummary {
  route: string;
  queries: number;
  totalBytes: number;
  dbCost: number;
  blockingMs: number;
}

export function computeRouteSummaries(): RouteSummary[] {
  const map = new Map<string, RouteSummary>();
  for (const r of getRecords()) {
    const route = r.owner.route || "/";
    let s = map.get(route);
    if (!s) {
      s = { route, queries: 0, totalBytes: 0, dbCost: 0, blockingMs: 0 };
      map.set(route, s);
    }
    s.queries++;
    s.totalBytes += r.payload?.bytes ?? 0;
    s.dbCost += r.dbCost ?? 0;
    s.blockingMs += r.durationMs ?? 0;
  }
  // Ensure visited routes appear even with no queries.
  for (const rt of getVisitedRoutes()) {
    if (!map.has(rt)) map.set(rt, { route: rt, queries: 0, totalBytes: 0, dbCost: 0, blockingMs: 0 });
  }
  return Array.from(map.values()).sort((a, b) => b.dbCost - a.dbCost);
}

export interface WaterfallEntry {
  key: string;
  route: string;
  startedAt: number;
  durationMs: number;
  fromCache: boolean;
  status: string;
  owner: string;
}

export function computeWaterfall(route?: string, limit = 40): WaterfallEntry[] {
  const recs = getRecords()
    .filter((r) => !route || r.owner.route === route)
    .filter((r) => r.durationMs !== undefined)
    .slice(-limit);
  return recs.map((r) => ({
    key: r.key,
    route: r.owner.route,
    startedAt: r.startedAt,
    durationMs: r.durationMs ?? 0,
    fromCache: r.fromCache,
    status: r.status,
    owner: r.owner.component || r.owner.hook || "?",
  }));
}
