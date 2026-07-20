/**
 * Query Telemetry V3 — Route performance scoring.
 * DEV-only. Purely derived from telemetry snapshots.
 */
import { getBudgets, detectQueryViolations, detectRouteViolations } from "./budgets";
import { aggregateByKey, computeRouteSummaries } from "./metrics";
import { getRecords } from "./storage";
import type { QueryAggregate } from "./types";

export interface ScoreReason {
  label: string;
  lostPoints: number;
}

export interface RouteScore {
  route: string;
  score: number;                       // 0..100
  grade: "Excellent" | "Good" | "Fair" | "Poor" | "Critical";
  queries: number;
  blockingQueries: number;
  payloadBytes: number;
  cacheHitRate: number;
  duplicateOwners: number;
  dbCost: number;
  refetches: number;
  violations: number;
  slowestKey?: string;
  slowestMs: number;
  reasons: ScoreReason[];
}

function grade(score: number): RouteScore["grade"] {
  if (score >= 90) return "Excellent";
  if (score >= 75) return "Good";
  if (score >= 60) return "Fair";
  if (score >= 40) return "Poor";
  return "Critical";
}

/** Per-route rollup that combines route summaries with per-key aggregates. */
export function computeRouteScores(): RouteScore[] {
  const b = getBudgets();
  const routes = computeRouteSummaries();
  const aggs = aggregateByKey();
  const routeRecords = new Map<string, ReturnType<typeof getRecords>[number][]>();
  for (const r of getRecords()) {
    const list = routeRecords.get(r.owner.route) ?? [];
    list.push(r);
    routeRecords.set(r.owner.route, list);
  }
  const violations = [...detectQueryViolations(aggs), ...detectRouteViolations()];

  return routes.map((r) => {
    const recs = routeRecords.get(r.route) ?? [];
    const network = recs.filter((x) => x.networkRequest).length;
    const hits = recs.filter((x) => x.fromCache).length;
    const chr = network + hits === 0 ? 1 : hits / (network + hits);

    const keysOnRoute = new Set(recs.map((x) => x.key));
    const routeAggs: QueryAggregate[] = aggs.filter((a) => keysOnRoute.has(a.key));
    const duplicateOwners = routeAggs.filter((a) => a.owners.size > b.duplicateOwners).length;
    const refetches = routeAggs.reduce((s, a) => s + a.refetches, 0);

    let slowestKey: string | undefined;
    let slowestMs = 0;
    for (const a of routeAggs) {
      if (a.avgDurationMs > slowestMs) {
        slowestMs = a.avgDurationMs;
        slowestKey = a.key;
      }
    }

    const routeViolations = violations.filter(
      (v) => v.subject === r.route || keysOnRoute.has(v.subject),
    );

    // Deductions ---------------------------------------------------------
    const reasons: ScoreReason[] = [];
    let score = 100;
    const deduct = (points: number, label: string) => {
      if (points <= 0) return;
      score -= points;
      reasons.push({ label, lostPoints: Math.round(points) });
    };

    if (r.queries > b.blockingQueries) {
      deduct(Math.min(20, (r.queries - b.blockingQueries) * 3), `Too many blocking queries (${r.queries})`);
    }
    if (r.blockingMs > b.blockingMs) {
      deduct(Math.min(20, (r.blockingMs / b.blockingMs - 1) * 15), `Blocking time ${r.blockingMs.toFixed(0)}ms`);
    }
    if (r.totalBytes > b.payloadBytes * 3) {
      deduct(Math.min(15, r.totalBytes / (b.payloadBytes * 3) * 5), `Large route payload ${(r.totalBytes / 1024).toFixed(0)} KB`);
    }
    if (network + hits > 0 && chr < b.minCacheHitRate) {
      deduct(Math.min(15, (b.minCacheHitRate - chr) * 40), `Low cache hit rate ${(chr * 100).toFixed(0)}%`);
    }
    if (duplicateOwners > 0) {
      deduct(Math.min(10, duplicateOwners * 4), `${duplicateOwners} queries with duplicate owners`);
    }
    if (r.dbCost > b.dbCost) {
      deduct(Math.min(10, (r.dbCost / b.dbCost - 1) * 5), `High DB cost ${r.dbCost.toLocaleString()}`);
    }
    if (refetches > b.refetches * 2) {
      deduct(Math.min(10, refetches / b.refetches), `${refetches} refetches`);
    }
    if (routeViolations.length > 0) {
      const errs = routeViolations.filter((v) => v.severity === "error").length;
      deduct(errs * 3, `${routeViolations.length} budget violations`);
    }

    const finalScore = Math.max(0, Math.min(100, Math.round(score)));
    reasons.sort((a, b) => b.lostPoints - a.lostPoints);

    return {
      route: r.route,
      score: finalScore,
      grade: grade(finalScore),
      queries: r.queries,
      blockingQueries: r.queries,
      payloadBytes: r.totalBytes,
      cacheHitRate: chr,
      duplicateOwners,
      dbCost: r.dbCost,
      refetches,
      violations: routeViolations.length,
      slowestKey,
      slowestMs,
      reasons,
    };
  }).sort((a, b) => a.score - b.score);
}
