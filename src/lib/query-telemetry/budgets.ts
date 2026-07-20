/**
 * Query Telemetry V3 — Performance budgets.
 *
 * DEV-only. Budgets are advisory thresholds; violations surface in the
 * dashboard but never change runtime behavior.
 */
import { aggregateByKey, computeOverview, computeRouteSummaries } from "./metrics";
import type { QueryAggregate } from "./types";

export interface Budgets {
  /** Per-network-fetch upper bound (ms). */
  durationMs: number;
  /** Per-fetch payload upper bound (bytes). */
  payloadBytes: number;
  /** Per-fetch row upper bound. */
  rows: number;
  /** Per-key aggregate DB-cost upper bound. */
  dbCost: number;
  /** Per-key retry count upper bound. */
  retries: number;
  /** Max distinct owners a single key should have. */
  duplicateOwners: number;
  /** Per-key refetch count upper bound. */
  refetches: number;
  /** Per-key invalidation count upper bound. */
  invalidations: number;
  /** Per-route blocking-time upper bound (ms). */
  blockingMs: number;
  /** Per-route minimum acceptable cache-hit ratio (0..1). */
  minCacheHitRate: number;
  /** Per-route blocking-query count upper bound. */
  blockingQueries: number;
}

export const DEFAULT_BUDGETS: Budgets = {
  durationMs: 1000,
  payloadBytes: 100 * 1024,
  rows: 500,
  dbCost: 75_000,
  retries: 3,
  duplicateOwners: 1,
  refetches: 3,
  invalidations: 5,
  blockingMs: 2000,
  minCacheHitRate: 0.4,
  blockingQueries: 6,
};

let current: Budgets = { ...DEFAULT_BUDGETS };

export function getBudgets(): Budgets {
  return { ...current };
}

export function setBudgets(next: Partial<Budgets>): Budgets {
  current = { ...current, ...next };
  return { ...current };
}

export function resetBudgets(): Budgets {
  current = { ...DEFAULT_BUDGETS };
  return { ...current };
}

export type ViolationScope = "query" | "route" | "overview";

export interface Violation {
  scope: ViolationScope;
  subject: string;                // key or route
  metric: keyof Budgets;
  actual: number;
  budget: number;
  severity: "warn" | "error";
  message: string;
}

function sev(ratio: number): "warn" | "error" {
  return ratio > 1.5 ? "error" : "warn";
}

export function detectQueryViolations(agg?: QueryAggregate[]): Violation[] {
  const b = getBudgets();
  const rows = agg ?? aggregateByKey();
  const out: Violation[] = [];
  for (const a of rows) {
    if (a.avgDurationMs > b.durationMs) {
      out.push({
        scope: "query", subject: a.key, metric: "durationMs",
        actual: +a.avgDurationMs.toFixed(0), budget: b.durationMs,
        severity: sev(a.avgDurationMs / b.durationMs),
        message: `Slow query: ${a.avgDurationMs.toFixed(0)}ms avg (budget ${b.durationMs}ms)`,
      });
    }
    if (a.avgBytes > b.payloadBytes) {
      out.push({
        scope: "query", subject: a.key, metric: "payloadBytes",
        actual: Math.round(a.avgBytes), budget: b.payloadBytes,
        severity: sev(a.avgBytes / b.payloadBytes),
        message: `Large payload: ${(a.avgBytes / 1024).toFixed(1)} KB (budget ${(b.payloadBytes / 1024).toFixed(0)} KB)`,
      });
    }
    if (a.totalRows / Math.max(1, a.network) > b.rows) {
      const avg = a.totalRows / Math.max(1, a.network);
      out.push({
        scope: "query", subject: a.key, metric: "rows",
        actual: Math.round(avg), budget: b.rows,
        severity: sev(avg / b.rows),
        message: `High row count: ${Math.round(avg)} rows (budget ${b.rows})`,
      });
    }
    if (a.dbCost > b.dbCost) {
      out.push({
        scope: "query", subject: a.key, metric: "dbCost",
        actual: a.dbCost, budget: b.dbCost,
        severity: sev(a.dbCost / b.dbCost),
        message: `High DB cost: ${a.dbCost.toLocaleString()} (budget ${b.dbCost.toLocaleString()})`,
      });
    }
    if (a.retries > b.retries) {
      out.push({
        scope: "query", subject: a.key, metric: "retries",
        actual: a.retries, budget: b.retries,
        severity: sev(a.retries / b.retries),
        message: `Excessive retries: ${a.retries} (budget ${b.retries})`,
      });
    }
    if (a.owners.size > b.duplicateOwners) {
      out.push({
        scope: "query", subject: a.key, metric: "duplicateOwners",
        actual: a.owners.size, budget: b.duplicateOwners,
        severity: sev(a.owners.size / Math.max(1, b.duplicateOwners)),
        message: `${a.owners.size} components own this query — hoist to a shared hook`,
      });
    }
    if (a.refetches > b.refetches) {
      out.push({
        scope: "query", subject: a.key, metric: "refetches",
        actual: a.refetches, budget: b.refetches,
        severity: sev(a.refetches / b.refetches),
        message: `Refetched ${a.refetches}× (budget ${b.refetches})`,
      });
    }
    if (a.invalidations > b.invalidations) {
      out.push({
        scope: "query", subject: a.key, metric: "invalidations",
        actual: a.invalidations, budget: b.invalidations,
        severity: sev(a.invalidations / b.invalidations),
        message: `Invalidated ${a.invalidations}× — check upstream mutation graph`,
      });
    }
  }
  return out;
}

export function detectRouteViolations(): Violation[] {
  const b = getBudgets();
  const routes = computeRouteSummaries();
  const out: Violation[] = [];
  for (const r of routes) {
    if (r.blockingMs > b.blockingMs) {
      out.push({
        scope: "route", subject: r.route, metric: "blockingMs",
        actual: Math.round(r.blockingMs), budget: b.blockingMs,
        severity: sev(r.blockingMs / b.blockingMs),
        message: `${r.route}: ${r.blockingMs.toFixed(0)}ms blocking (budget ${b.blockingMs}ms)`,
      });
    }
    if (r.queries > b.blockingQueries) {
      out.push({
        scope: "route", subject: r.route, metric: "blockingQueries",
        actual: r.queries, budget: b.blockingQueries,
        severity: sev(r.queries / b.blockingQueries),
        message: `${r.route}: ${r.queries} queries on load (budget ${b.blockingQueries})`,
      });
    }
  }
  return out;
}

export function detectOverviewViolations(): Violation[] {
  const b = getBudgets();
  const o = computeOverview();
  const out: Violation[] = [];
  const total = o.cacheHits + o.networkRequests;
  if (total > 0 && o.cacheHitRate < b.minCacheHitRate) {
    out.push({
      scope: "overview", subject: "global", metric: "minCacheHitRate",
      actual: +o.cacheHitRate.toFixed(2), budget: b.minCacheHitRate,
      severity: sev(b.minCacheHitRate / Math.max(0.01, o.cacheHitRate)),
      message: `Cache hit rate ${(o.cacheHitRate * 100).toFixed(0)}% (target ≥${(b.minCacheHitRate * 100).toFixed(0)}%)`,
    });
  }
  return out;
}

export function detectAllViolations(): Violation[] {
  return [
    ...detectOverviewViolations(),
    ...detectRouteViolations(),
    ...detectQueryViolations(),
  ];
}

export function violationsForKey(key: string): Violation[] {
  return detectQueryViolations().filter((v) => v.subject === key);
}

export function violationsForRoute(route: string): Violation[] {
  return detectAllViolations().filter((v) => v.subject === route);
}
