/**
 * Dev-only React Query monitor.
 *
 * Every export in this file is gated by `import.meta.env.DEV`. In production
 * builds `attachQueryMonitor()` is a no-op and Vite tree-shakes the rest via
 * the DCE pass over the `if (!import.meta.env.DEV) return;` early-exits.
 *
 * To keep the module out of the production bundle entirely, only import it
 * from a `if (import.meta.env.DEV)` branch (see `src/router.tsx` and
 * `src/routes/__root.tsx`).
 */
import type { Query, QueryCacheNotifyEvent, QueryClient } from "@tanstack/react-query";

export type RefetchReason =
  | "window-focus"
  | "reconnect"
  | "mutation"
  | "manual"
  | "stale"
  | "route-change"
  | "polling"
  | "unknown";

export interface QueryEventRecord {
  id: string;
  key: string;
  route: string;
  startedAt: number;
  finishedAt?: number;
  durationMs?: number;
  status: "pending" | "success" | "error";
  fromCache: boolean;
  deduplicated: boolean;
  refetches: number;
  retries: number;
  reason: RefetchReason;
  initiator?: string;
}

export interface InvalidationRecord {
  key: string;
  time: number;
  source: string;
  mutation?: string;
}

interface RouteStats {
  route: string;
  queries: number;
  network: number;
  cacheHits: number;
  duplicates: number;
  refetches: number;
  totalDurationMs: number;
  durationSamples: number;
}

interface WarningRecord {
  kind:
    | "rapid-repeat"
    | "render-loop"
    | "duplicate-on-page"
    | "cross-component-duplicate"
    | "slow-query"
    | "bad-refetch-config";
  key: string;
  detail: string;
  at: number;
  route: string;
}

interface MonitorState {
  events: QueryEventRecord[];
  invalidations: InvalidationRecord[];
  warnings: WarningRecord[];
  routeStats: Map<string, RouteStats>;
  currentRoute: string;
  visitedRoutes: string[];
  lastFetchByKey: Map<string, number>;
  fetchesInWindow: Map<string, number[]>;
  pageFetchesByKey: Map<string, number>;
  activeReasonHint: RefetchReason;
  activeMutationHint?: string;
  activeInitiatorHint?: string;
  subscribers: Set<() => void>;
}

const state: MonitorState = {
  events: [],
  invalidations: [],
  warnings: [],
  routeStats: new Map(),
  currentRoute: typeof window !== "undefined" ? window.location.pathname : "/",
  visitedRoutes: [],
  lastFetchByKey: new Map(),
  fetchesInWindow: new Map(),
  pageFetchesByKey: new Map(),
  activeReasonHint: "unknown",
  subscribers: new Set(),
};

const MAX_EVENTS = 500;
const MAX_INVALIDATIONS = 200;
const MAX_WARNINGS = 200;
const RAPID_REPEAT_MS = 5_000;
const SLOW_QUERY_MS = 1_000;

function keyOf(query: Query): string {
  try {
    return JSON.stringify(query.queryKey);
  } catch {
    return String(query.queryKey);
  }
}

function notify() {
  state.subscribers.forEach((fn) => {
    try {
      fn();
    } catch {}
  });
}

function ensureRouteStats(route: string): RouteStats {
  let s = state.routeStats.get(route);
  if (!s) {
    s = {
      route,
      queries: 0,
      network: 0,
      cacheHits: 0,
      duplicates: 0,
      refetches: 0,
      totalDurationMs: 0,
      durationSamples: 0,
    };
    state.routeStats.set(route, s);
  }
  return s;
}

function pushWarning(w: WarningRecord) {
  state.warnings.push(w);
  if (state.warnings.length > MAX_WARNINGS) state.warnings.shift();
  // eslint-disable-next-line no-console
  console.warn(`[QueryMonitor] ${w.kind}: ${w.key} — ${w.detail}`);
}

function pushEvent(ev: QueryEventRecord) {
  state.events.push(ev);
  if (state.events.length > MAX_EVENTS) state.events.shift();
}

function detectPatterns(key: string, now: number, route: string) {
  // Rapid repeat: same key runs >1× within 5s
  const arr = state.fetchesInWindow.get(key) ?? [];
  const trimmed = arr.filter((t) => now - t < RAPID_REPEAT_MS);
  trimmed.push(now);
  state.fetchesInWindow.set(key, trimmed);
  if (trimmed.length >= 3) {
    pushWarning({
      kind: "rapid-repeat",
      key,
      route,
      at: now,
      detail: `${trimmed.length}× within 5s — likely render loop or missing memoization`,
    });
  } else if (trimmed.length === 2) {
    pushWarning({
      kind: "rapid-repeat",
      key,
      route,
      at: now,
      detail: `2× within 5s (${now - trimmed[0]}ms apart)`,
    });
  }

  // Duplicate on same page: same key fetched multiple times this page visit
  const pageCount = (state.pageFetchesByKey.get(key) ?? 0) + 1;
  state.pageFetchesByKey.set(key, pageCount);
  if (pageCount === 2) {
    pushWarning({
      kind: "duplicate-on-page",
      key,
      route,
      at: now,
      detail: `Fetched ${pageCount}× on this page`,
    });
  }
}

function guessReason(query: Query): RefetchReason {
  // Explicit hint set by our overrides wins
  const hint = state.activeReasonHint;
  state.activeReasonHint = "unknown";
  if (hint !== "unknown") return hint;

  const meta = query.state;
  if (meta.fetchFailureCount > 0) return "unknown";
  if ((query.options as { refetchInterval?: unknown }).refetchInterval) return "polling";
  if (query.state.dataUpdateCount === 0) return "unknown"; // first fetch
  if (query.isStale()) return "stale";
  return "unknown";
}

function isDev(): boolean {
  return typeof import.meta !== "undefined" && !!import.meta.env?.DEV;
}

/**
 * Attach the monitor to a QueryClient. Safe to call in any environment —
 * returns immediately in production.
 */
export function attachQueryMonitor(client: QueryClient): () => void {
  if (!isDev()) return () => {};

  const queryCache = client.getQueryCache();
  const mutationCache = client.getMutationCache();

  // Wrap invalidateQueries to capture the source stack.
  const origInvalidate = client.invalidateQueries.bind(client);
  client.invalidateQueries = ((...args: Parameters<typeof origInvalidate>) => {
    const filters = args[0] as { queryKey?: unknown } | undefined;
    const key = filters?.queryKey ? JSON.stringify(filters.queryKey) : "<all>";
    const source = captureCallerFrame();
    const inv: InvalidationRecord = {
      key,
      time: Date.now(),
      source,
      mutation: state.activeMutationHint,
    };
    state.invalidations.push(inv);
    if (state.invalidations.length > MAX_INVALIDATIONS) state.invalidations.shift();
    // eslint-disable-next-line no-console
    console.info(
      `[QueryMonitor] invalidated ${key}${inv.mutation ? ` reason=${inv.mutation}` : ""} source=${source}`,
    );
    // Any subsequent fetch triggered by this invalidation is a "mutation" refetch.
    state.activeReasonHint = "mutation";
    setTimeout(() => {
      if (state.activeReasonHint === "mutation") state.activeReasonHint = "unknown";
    }, 0);
    return origInvalidate(...args);
  }) as typeof client.invalidateQueries;

  const pending = new Map<string, { start: number; retriesBefore: number }>();

  const unsubQ = queryCache.subscribe((event: QueryCacheNotifyEvent) => {
    const query = event.query;
    const key = keyOf(query);
    const route = state.currentRoute;

    if (event.type === "updated" && event.action.type === "fetch") {
      const now = performance.now();
      const dedup = pending.has(key);
      pending.set(key, { start: now, retriesBefore: query.state.fetchFailureCount });

      const reason = guessReason(query);
      detectPatterns(key, Date.now(), route);
      state.lastFetchByKey.set(key, Date.now());

      const rec: QueryEventRecord = {
        id: `${key}#${now}`,
        key,
        route,
        startedAt: now,
        status: "pending",
        fromCache: false,
        deduplicated: dedup,
        refetches: query.state.dataUpdateCount,
        retries: 0,
        reason,
        initiator: state.activeInitiatorHint,
      };
      pushEvent(rec);

      const stats = ensureRouteStats(route);
      stats.queries += 1;
      stats.network += 1;
      if (dedup) stats.duplicates += 1;
      if (query.state.dataUpdateCount > 0) stats.refetches += 1;
      notify();
    }

    if (event.type === "updated" && event.action.type === "success") {
      const p = pending.get(key);
      if (p) {
        const finished = performance.now();
        const dur = finished - p.start;
        const last = [...state.events].reverse().find((e) => e.key === key && !e.finishedAt);
        if (last) {
          last.finishedAt = finished;
          last.durationMs = dur;
          last.status = "success";
        }
        const stats = ensureRouteStats(route);
        stats.totalDurationMs += dur;
        stats.durationSamples += 1;
        if (dur > SLOW_QUERY_MS) {
          pushWarning({
            kind: "slow-query",
            key,
            route,
            at: Date.now(),
            detail: `${dur.toFixed(0)}ms (> ${SLOW_QUERY_MS}ms)`,
          });
        }
        pending.delete(key);
        notify();
      }
    }

    if (event.type === "updated" && event.action.type === "error") {
      const p = pending.get(key);
      if (p) {
        const finished = performance.now();
        const last = [...state.events].reverse().find((e) => e.key === key && !e.finishedAt);
        if (last) {
          last.finishedAt = finished;
          last.durationMs = finished - p.start;
          last.status = "error";
          last.retries = query.state.fetchFailureCount - p.retriesBefore;
        }
        pending.delete(key);
        notify();
      }
    }

    if (event.type === "observerResultsUpdated") {
      // Cache hit: an observer got data without a fetch action being dispatched.
      const q = query.state;
      if (q.status === "success" && q.fetchStatus === "idle") {
        const stats = ensureRouteStats(route);
        stats.cacheHits += 1;
      }
    }
  });

  const unsubM = mutationCache.subscribe((event) => {
    if (event.type === "updated" && event.mutation.state.status === "pending") {
      const options = event.mutation.options as { mutationKey?: unknown };
      state.activeMutationHint = options.mutationKey
        ? JSON.stringify(options.mutationKey)
        : "mutation";
    }
  });

  // Route change tracking via history + popstate.
  const trackRoute = () => {
    const next = window.location.pathname;
    if (next !== state.currentRoute) {
      printRouteSummary(state.currentRoute);
      if (!state.visitedRoutes.includes(next)) state.visitedRoutes.push(next);
      state.currentRoute = next;
      state.pageFetchesByKey.clear();
      state.activeReasonHint = "route-change";
    }
  };
  const origPush = history.pushState.bind(history);
  const origReplace = history.replaceState.bind(history);
  history.pushState = (...args) => {
    const r = origPush(...args);
    trackRoute();
    return r;
  };
  history.replaceState = (...args) => {
    const r = origReplace(...args);
    trackRoute();
    return r;
  };
  window.addEventListener("popstate", trackRoute);

  const onUnload = () => printSessionSummary();
  window.addEventListener("beforeunload", onUnload);
  window.addEventListener("focus", () => {
    state.activeReasonHint = "window-focus";
  });
  window.addEventListener("online", () => {
    state.activeReasonHint = "reconnect";
  });

  // Expose a global handle for ad-hoc console use.
  (window as unknown as { __queryMonitor?: unknown }).__queryMonitor = {
    getReport,
    exportReport,
    getState: () => state,
  };

  state.visitedRoutes.push(state.currentRoute);

  return () => {
    unsubQ();
    unsubM();
    history.pushState = origPush;
    history.replaceState = origReplace;
    window.removeEventListener("popstate", trackRoute);
    window.removeEventListener("beforeunload", onUnload);
  };
}

function captureCallerFrame(): string {
  const stack = new Error().stack ?? "";
  const lines = stack.split("\n").slice(3, 8);
  const app = lines.find((l) => l.includes("/src/") && !l.includes("query-monitor"));
  const match = app?.match(/\/src\/([^:)]+)(?::(\d+))?/);
  return match ? `${match[1]}${match[2] ? `:${match[2]}` : ""}` : "unknown";
}

export function subscribe(fn: () => void): () => void {
  if (!isDev()) return () => {};
  state.subscribers.add(fn);
  return () => state.subscribers.delete(fn);
}

export function getSnapshot() {
  const totalHits = Array.from(state.routeStats.values()).reduce((a, s) => a + s.cacheHits, 0);
  const totalNet = Array.from(state.routeStats.values()).reduce((a, s) => a + s.network, 0);
  const totalDup = Array.from(state.routeStats.values()).reduce((a, s) => a + s.duplicates, 0);
  const totalRef = Array.from(state.routeStats.values()).reduce((a, s) => a + s.refetches, 0);
  const active = state.events.filter((e) => !e.finishedAt).length;
  const hitRate = totalHits + totalNet === 0 ? 0 : totalHits / (totalHits + totalNet);
  return {
    currentRoute: state.currentRoute,
    activeQueries: active,
    network: totalNet,
    cacheHits: totalHits,
    duplicates: totalDup,
    refetches: totalRef,
    hitRate,
  };
}

export function printRouteSummary(route: string) {
  if (!isDev()) return;
  const s = state.routeStats.get(route);
  if (!s || s.queries === 0) return;
  const avg = s.durationSamples ? s.totalDurationMs / s.durationSamples : 0;
  const label = route || "/";
  // eslint-disable-next-line no-console
  console.log(
    `\n========== ${label} ==========\n` +
      `Queries: ${s.queries}\n` +
      `Network Requests: ${s.network}\n` +
      `Cache Hits: ${s.cacheHits}\n` +
      `Duplicate Queries: ${s.duplicates}\n` +
      `Refetches: ${s.refetches}\n` +
      `Average Duration: ${avg.toFixed(0)}ms\n` +
      `${"=".repeat(20 + label.length)}\n`,
  );
}

export function getReport() {
  const byKey = new Map<
    string,
    { key: string; count: number; totalMs: number; refetches: number; slow: number }
  >();
  for (const ev of state.events) {
    const b = byKey.get(ev.key) ?? { key: ev.key, count: 0, totalMs: 0, refetches: 0, slow: 0 };
    b.count += 1;
    b.totalMs += ev.durationMs ?? 0;
    if (ev.refetches > 0) b.refetches += 1;
    if ((ev.durationMs ?? 0) > SLOW_QUERY_MS) b.slow += 1;
    byKey.set(ev.key, b);
  }
  const rows = Array.from(byKey.values());
  const topExpensive = [...rows].sort((a, b) => b.totalMs - a.totalMs).slice(0, 20);
  const topDuplicate = [...rows]
    .filter((r) => r.count > 1)
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);
  const refetchReasonCounts: Record<RefetchReason, number> = {
    "window-focus": 0,
    reconnect: 0,
    mutation: 0,
    manual: 0,
    stale: 0,
    "route-change": 0,
    polling: 0,
    unknown: 0,
  };
  for (const ev of state.events) refetchReasonCounts[ev.reason] += 1;

  const totalNet = Array.from(state.routeStats.values()).reduce((a, s) => a + s.network, 0);
  const totalHits = Array.from(state.routeStats.values()).reduce((a, s) => a + s.cacheHits, 0);
  const hitRate = totalHits + totalNet === 0 ? 0 : totalHits / (totalHits + totalNet);

  const mostRequested = rows.sort((a, b) => b.count - a.count)[0]?.key ?? "n/a";
  const slowQueries = rows.reduce((a, r) => a + r.slow, 0);
  const duplicates = Array.from(state.routeStats.values()).reduce(
    (a, s) => a + s.duplicates,
    0,
  );
  // Rough credit-waste heuristic: every duplicate + every refetch triggered
  // by focus/reconnect/unknown is avoidable.
  const wasted =
    duplicates +
    refetchReasonCounts["window-focus"] +
    refetchReasonCounts.reconnect +
    Math.floor(refetchReasonCounts.unknown * 0.3);

  const recs: string[] = [];
  if (duplicates > 5)
    recs.push(`Found ${duplicates} duplicate fetches — hoist queries to a common parent or share via context.`);
  if (refetchReasonCounts["window-focus"] > 0)
    recs.push("Some query still refetches on window focus — check per-query overrides.");
  if (refetchReasonCounts.polling > totalNet * 0.3)
    recs.push("Polling accounts for >30% of network traffic; consider Realtime for admin dashboards.");
  if (topExpensive[0] && topExpensive[0].totalMs > 5000)
    recs.push(`Top query ${topExpensive[0].key} spent ${topExpensive[0].totalMs.toFixed(0)}ms — optimize its server function or add a covering index.`);
  if (hitRate < 0.5 && totalNet > 20)
    recs.push(`Cache hit rate is ${(hitRate * 100).toFixed(0)}%; raise staleTime on stable reads.`);

  return {
    generatedAt: new Date().toISOString(),
    visitedRoutes: state.visitedRoutes,
    totals: {
      queries: state.events.length,
      network: totalNet,
      cacheHits: totalHits,
      duplicates,
      refetches: Array.from(state.routeStats.values()).reduce((a, s) => a + s.refetches, 0),
      slowQueries,
      hitRate,
      mostRequested,
      estimatedCreditWaste: wasted,
    },
    topExpensive,
    topDuplicate,
    refetchReasonCounts,
    warnings: state.warnings.slice(-100),
    invalidations: state.invalidations.slice(-100),
    recommendations: recs,
  };
}

export function exportReport() {
  if (!isDev()) return;
  const report = getReport();
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `query-monitor-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  // eslint-disable-next-line no-console
  console.log("[QueryMonitor] report exported", report);
}

export function printSessionSummary() {
  if (!isDev()) return;
  const r = getReport();
  const lines = [
    "",
    "========== Session ==========",
    `Visited Pages: ${r.visitedRoutes.length}`,
    ...r.visitedRoutes.map((p) => `  • ${p}`),
    `Database Queries: ${r.totals.queries}`,
    `Network Requests: ${r.totals.network}`,
    `Cache Hits: ${r.totals.cacheHits}`,
    `Duplicate Queries: ${r.totals.duplicates}`,
    `Refetches: ${r.totals.refetches}`,
    `Slow Queries (>${SLOW_QUERY_MS}ms): ${r.totals.slowQueries}`,
    `Most Requested Query: ${r.totals.mostRequested}`,
    `Estimated Cache Hit Rate: ${(r.totals.hitRate * 100).toFixed(0)}%`,
    `Estimated Wasted Fetches: ${r.totals.estimatedCreditWaste}`,
    "============================",
  ];
  // eslint-disable-next-line no-console
  console.log(lines.join("\n"));
}
