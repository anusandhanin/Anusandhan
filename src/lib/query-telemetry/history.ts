/**
 * Query Telemetry V3 — Historical sessions in localStorage.
 * DEV-only. Persists a snapshot per session so trends survive reloads.
 */
import { computeOverview, computeRouteSummaries } from "./metrics";
import { computeRouteScores } from "./scoring";
import { detectAllViolations } from "./budgets";

const KEY = "qt.v3.history";
const MAX_SESSIONS = 50;
const MAX_DAYS = 30;

export interface SessionSnapshot {
  id: string;
  startedAt: number;
  endedAt: number;
  totalQueries: number;
  networkRequests: number;
  cacheHitRate: number;
  totalBytes: number;
  estimatedDbCost: number;
  duplicateOwners: number;
  duplicateQueries: number;
  avgDurationMs: number;
  violations: number;
  routes: Array<{ route: string; score: number; queries: number; blockingMs: number; dbCost: number; payloadBytes: number }>;
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
}

function read(): SessionSnapshot[] {
  if (typeof localStorage === "undefined") return [];
  return safeParse<SessionSnapshot[]>(localStorage.getItem(KEY), []);
}

function write(list: SessionSnapshot[]): void {
  if (typeof localStorage === "undefined") return;
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* quota */ }
}

let currentId = `s-${Date.now()}`;
let sessionStart = Date.now();

export function beginSession(): void {
  currentId = `s-${Date.now()}`;
  sessionStart = Date.now();
}

export function snapshotCurrentSession(): SessionSnapshot {
  const o = computeOverview();
  const rs = computeRouteScores();
  const summaries = computeRouteSummaries();
  const byRoute = new Map(summaries.map((s) => [s.route, s]));
  return {
    id: currentId,
    startedAt: sessionStart,
    endedAt: Date.now(),
    totalQueries: o.totalQueries,
    networkRequests: o.networkRequests,
    cacheHitRate: o.cacheHitRate,
    totalBytes: o.totalBytes,
    estimatedDbCost: o.estimatedDbCost,
    duplicateOwners: o.duplicateOwners,
    duplicateQueries: o.duplicateQueries,
    avgDurationMs: o.avgDurationMs,
    violations: detectAllViolations().length,
    routes: rs.map((r) => ({
      route: r.route,
      score: r.score,
      queries: r.queries,
      blockingMs: byRoute.get(r.route)?.blockingMs ?? 0,
      dbCost: r.dbCost,
      payloadBytes: r.payloadBytes,
    })),
  };
}

export function persistCurrentSession(): SessionSnapshot {
  const snap = snapshotCurrentSession();
  const list = read().filter((s) => s.id !== snap.id);
  list.push(snap);
  const cutoff = Date.now() - MAX_DAYS * 24 * 60 * 60 * 1000;
  const pruned = list
    .filter((s) => s.endedAt >= cutoff)
    .sort((a, b) => a.endedAt - b.endedAt)
    .slice(-MAX_SESSIONS);
  write(pruned);
  return snap;
}

export function getSessions(): SessionSnapshot[] {
  return read().slice().sort((a, b) => a.endedAt - b.endedAt);
}

export function clearHistory(): void {
  if (typeof localStorage !== "undefined") localStorage.removeItem(KEY);
}

export interface CompareSet {
  current: SessionSnapshot;
  previous?: SessionSnapshot;
  best?: SessionSnapshot;
  average?: SessionSnapshot;
}

export function getCompareSet(): CompareSet {
  const current = snapshotCurrentSession();
  const history = getSessions().filter((s) => s.id !== current.id);
  const previous = history[history.length - 1];
  const best = history.slice().sort((a, b) => a.estimatedDbCost - b.estimatedDbCost)[0];

  let average: SessionSnapshot | undefined;
  if (history.length > 0) {
    const n = history.length;
    const sum = history.reduce(
      (acc, s) => {
        acc.totalQueries += s.totalQueries;
        acc.networkRequests += s.networkRequests;
        acc.cacheHitRate += s.cacheHitRate;
        acc.totalBytes += s.totalBytes;
        acc.estimatedDbCost += s.estimatedDbCost;
        acc.duplicateOwners += s.duplicateOwners;
        acc.duplicateQueries += s.duplicateQueries;
        acc.avgDurationMs += s.avgDurationMs;
        acc.violations += s.violations;
        return acc;
      },
      { totalQueries: 0, networkRequests: 0, cacheHitRate: 0, totalBytes: 0, estimatedDbCost: 0, duplicateOwners: 0, duplicateQueries: 0, avgDurationMs: 0, violations: 0 },
    );
    average = {
      id: "average",
      startedAt: 0,
      endedAt: 0,
      totalQueries: sum.totalQueries / n,
      networkRequests: sum.networkRequests / n,
      cacheHitRate: sum.cacheHitRate / n,
      totalBytes: sum.totalBytes / n,
      estimatedDbCost: sum.estimatedDbCost / n,
      duplicateOwners: sum.duplicateOwners / n,
      duplicateQueries: sum.duplicateQueries / n,
      avgDurationMs: sum.avgDurationMs / n,
      violations: sum.violations / n,
      routes: [],
    };
  }

  return { current, previous, best, average };
}

export interface TrendPoint {
  at: number;
  queries: number;
  payloadKB: number;
  dbCost: number;
  cacheHitRate: number;
  duplicateOwners: number;
  slowMs: number;
  avgRouteScore: number;
}

export function getTrendPoints(): TrendPoint[] {
  return getSessions().map((s) => ({
    at: s.endedAt,
    queries: s.totalQueries,
    payloadKB: s.totalBytes / 1024,
    dbCost: s.estimatedDbCost,
    cacheHitRate: s.cacheHitRate,
    duplicateOwners: s.duplicateOwners,
    slowMs: s.avgDurationMs,
    avgRouteScore: s.routes.length ? s.routes.reduce((a, r) => a + r.score, 0) / s.routes.length : 100,
  }));
}
