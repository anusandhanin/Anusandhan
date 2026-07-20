/**
 * Query Telemetry V3 — Regression detection.
 * Compares current session with historical average.
 */
import { getCompareSet, type SessionSnapshot } from "./history";

export type Direction = "improved" | "neutral" | "regressed";

export interface RegressionRow {
  metric: string;
  current: number;
  baseline: number;
  delta: number;
  deltaPct: number;
  direction: Direction;
  format: "number" | "bytes" | "ms" | "percent";
  /** true when smaller is better (delta<0 = improvement). */
  smallerIsBetter: boolean;
}

function classify(delta: number, tolerance: number, smallerIsBetter: boolean): Direction {
  if (Math.abs(delta) <= tolerance) return "neutral";
  const improved = smallerIsBetter ? delta < 0 : delta > 0;
  return improved ? "improved" : "regressed";
}

export function detectRegressions(): RegressionRow[] {
  const set = getCompareSet();
  const baseline = set.average ?? set.previous;
  if (!baseline) return [];
  const c = set.current;

  const build = (
    metric: string,
    cur: number,
    base: number,
    smallerIsBetter: boolean,
    tolerancePct: number,
    format: RegressionRow["format"],
  ): RegressionRow => {
    const delta = cur - base;
    const pct = base === 0 ? 0 : (delta / base) * 100;
    return {
      metric,
      current: cur,
      baseline: base,
      delta,
      deltaPct: pct,
      direction: classify(pct, tolerancePct, smallerIsBetter),
      format,
      smallerIsBetter,
    };
  };

  return [
    build("Queries", c.totalQueries, baseline.totalQueries, true, 10, "number"),
    build("Network requests", c.networkRequests, baseline.networkRequests, true, 10, "number"),
    build("Payload", c.totalBytes, baseline.totalBytes, true, 15, "bytes"),
    build("DB cost", c.estimatedDbCost, baseline.estimatedDbCost, true, 15, "number"),
    build("Cache hit rate", c.cacheHitRate, baseline.cacheHitRate, false, 5, "percent"),
    build("Duplicate owners", c.duplicateOwners, baseline.duplicateOwners, true, 0, "number"),
    build("Avg duration", c.avgDurationMs, baseline.avgDurationMs, true, 10, "ms"),
    build("Violations", c.violations, baseline.violations, true, 0, "number"),
  ];
}

export interface RouteRegression {
  route: string;
  currentScore: number;
  baselineScore: number;
  delta: number;
  direction: Direction;
}

export function detectRouteRegressions(): RouteRegression[] {
  const set = getCompareSet();
  const baseline = set.average?.routes.length ? set.average : set.previous;
  if (!baseline) return [];
  const baseByRoute = new Map<string, number>();
  for (const r of baseline.routes) {
    baseByRoute.set(r.route, (baseByRoute.get(r.route) ?? 0) + r.score);
  }
  const out: RouteRegression[] = [];
  for (const r of set.current.routes) {
    const bs = baseByRoute.get(r.route);
    if (bs == null) continue;
    const delta = r.score - bs;
    out.push({
      route: r.route,
      currentScore: r.score,
      baselineScore: bs,
      delta,
      direction: classify(delta, 3, false),
    });
  }
  return out.sort((a, b) => a.delta - b.delta);
}

export function summarizeRegressions(rows: RegressionRow[] = detectRegressions()): {
  improved: number; neutral: number; regressed: number;
} {
  return rows.reduce(
    (acc, r) => { acc[r.direction]++; return acc; },
    { improved: 0, neutral: 0, regressed: 0 },
  );
}

export type _S = SessionSnapshot; // re-export helper
