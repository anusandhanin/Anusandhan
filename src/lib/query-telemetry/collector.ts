/**
 * Collector — attach to a TanStack QueryClient and record every fetch,
 * cache hit, retry, and invalidation into the telemetry buffer.
 *
 * DEV-ONLY. `attach()` is a no-op in production and the whole module is
 * expected to be imported behind an `import.meta.env.DEV` branch.
 */
import type { Query, QueryCacheNotifyEvent, QueryClient } from "@tanstack/react-query";
import { notify } from "./events";
import { bandForCost, computeDbCost } from "./metrics";
import { measurePayload } from "./serialization";
import {
  findPendingByKey,
  markRouteVisit,
  pushInvalidation,
  pushRecord,
} from "./storage";
import type { OwnerFrame, TelemetryRecord } from "./types";

const isDev = () => typeof import.meta !== "undefined" && !!import.meta.env?.DEV;

let currentRoute = typeof window !== "undefined" ? window.location.pathname : "/";
let activeMutationHint: string | undefined;
let activeInvalidationHint: string | undefined;

function stringifyKey(k: unknown): string {
  try {
    return JSON.stringify(k);
  } catch {
    return String(k);
  }
}

/** Best-effort feature classification based on route + key prefix. */
function classifyFeature(key: string, route: string): string {
  const first = (() => {
    try {
      const arr = JSON.parse(key);
      return Array.isArray(arr) ? String(arr[0] ?? "") : "";
    } catch {
      return "";
    }
  })();
  if (first.startsWith("raman")) return "Raman";
  if (first.startsWith("nova")) return "Nova";
  if (first.startsWith("tutor")) return "Tutor";
  if (first.startsWith("reader")) return "Reader";
  if (first.startsWith("sp-") || first.startsWith("planner")) return "Study Plan";
  if (first.startsWith("admin")) return "Admin";
  if (first.startsWith("hub-") || first.startsWith("ai-notes") || first.startsWith("ai-folders")) return "Notes";
  if (first.startsWith("exam") || first.startsWith("my-exam")) return "Exam Context";
  if (first.startsWith("user-") || first.startsWith("profile-") || first === "entitlement") return "Identity";
  if (first.startsWith("student-intelligence") || first.startsWith("learning")) return "Learning Intelligence";
  if (first.startsWith("mistake")) return "Mistake Book";
  if (first.startsWith("pyq")) return "PYQs";
  if (first.startsWith("community") || first.startsWith("referral")) return "Community";
  if (route.startsWith("/admin")) return "Admin";
  if (route.startsWith("/raman")) return "Raman";
  return "General";
}

/**
 * Parse `new Error().stack` and pick out the first frame from `/src/`
 * that isn't in this module or `react-query` internals.
 */
function captureOwner(key: string): OwnerFrame {
  const stack = new Error().stack ?? "";
  const lines = stack.split("\n");
  const appFrames = lines
    .filter((l) => l.includes("/src/"))
    .filter((l) => !l.includes("/query-telemetry/"))
    .filter((l) => !l.includes("react-query"))
    .slice(0, 6);

  let hook: string | undefined;
  let component: string | undefined;
  let provider: string | undefined;

  for (const line of appFrames) {
    // "    at useStudentIntelligence (…/hooks/use-student-intelligence.ts:12:3)"
    const m = line.match(/at\s+([A-Za-z0-9_$.]+)\s+\(/);
    if (!m) continue;
    const name = m[1];
    if (!hook && /^use[A-Z]/.test(name)) hook = name;
    else if (!component && /^[A-Z]/.test(name) && !/Provider$/.test(name)) component = name;
    else if (!provider && /Provider$/.test(name)) provider = name;
  }

  const route = currentRoute;
  return {
    hook,
    component,
    provider,
    route,
    feature: classifyFeature(key, route),
    raw: appFrames.join("\n"),
  };
}

function trackRoute() {
  const next = window.location.pathname;
  if (next !== currentRoute) {
    currentRoute = next;
    markRouteVisit(next);
  }
}

let attached = false;

export function attachTelemetry(client: QueryClient): () => void {
  if (!isDev() || attached) return () => {};
  attached = true;

  markRouteVisit(currentRoute);

  // Install Supabase PostgREST/RPC fingerprinting alongside query telemetry.
  let uninstallSb: (() => void) | null = null;
  void import("./supabase-fingerprint").then((m) => {
    uninstallSb = m.installSupabaseFingerprinting();
  }).catch(() => { /* ignore */ });


  // -- 1. Instrument invalidateQueries so we can attribute refetches. --
  const originalInvalidate = client.invalidateQueries.bind(client);
  client.invalidateQueries = ((...args: Parameters<typeof originalInvalidate>) => {
    const filters = args[0] as { queryKey?: unknown } | undefined;
    const key = filters?.queryKey ? stringifyKey(filters.queryKey) : "<all>";
    const source = captureCallerFrame();
    pushInvalidation({
      at: Date.now(),
      key,
      source,
      mutation: activeMutationHint,
      affectedRoutes: [currentRoute],
    });
    activeInvalidationHint = key;
    setTimeout(() => {
      if (activeInvalidationHint === key) activeInvalidationHint = undefined;
    }, 50);
    return originalInvalidate(...args);
  }) as typeof client.invalidateQueries;

  const pending = new Map<string, { start: number; retriesBefore: number; owner: OwnerFrame }>();

  const unsubQ = client.getQueryCache().subscribe((event: QueryCacheNotifyEvent) => {
    const query = event.query as Query;
    const key = stringifyKey(query.queryKey);

    if (event.type === "updated" && event.action.type === "fetch") {
      const start = performance.now();
      const owner = captureOwner(key);
      pending.set(key, { start, retriesBefore: query.state.fetchFailureCount, owner });

      const rec: TelemetryRecord = {
        id: `${key}#${start}`,
        key,
        keyArr: query.queryKey as unknown[],
        status: "pending",
        startedAt: start,
        retries: 0,
        fromCache: false,
        networkRequest: true,
        owner,
        invalidatedBy: activeInvalidationHint,
      };
      pushRecord(rec);
      notify();
    }

    if (event.type === "updated" && event.action.type === "success") {
      const p = pending.get(key);
      if (!p) return;
      const finished = performance.now();
      const rec = findPendingByKey(key);
      if (rec) {
        rec.finishedAt = finished;
        rec.durationMs = finished - p.start;
        rec.status = "success";
        rec.retries = Math.max(0, query.state.fetchFailureCount - p.retriesBefore);
        rec.responseStatus = 200;
        try {
          rec.payload = measurePayload(query.state.data);
        } catch {
          /* ignore */
        }
        rec.dbCost = computeDbCost(rec);
        rec.dbCostBand = bandForCost(rec.dbCost);
      }
      pending.delete(key);
      notify();
    }

    if (event.type === "updated" && event.action.type === "error") {
      const p = pending.get(key);
      if (!p) return;
      const finished = performance.now();
      const rec = findPendingByKey(key);
      if (rec) {
        rec.finishedAt = finished;
        rec.durationMs = finished - p.start;
        rec.status = "error";
        rec.retries = Math.max(0, query.state.fetchFailureCount - p.retriesBefore);
        rec.responseStatus = 500;
      }
      pending.delete(key);
      notify();
    }

    if (event.type === "observerResultsUpdated") {
      const q = query.state;
      if (q.status === "success" && q.fetchStatus === "idle") {
        // Cache hit — a subscriber read from the cache without a fetch.
        const owner = captureOwner(key);
        const rec: TelemetryRecord = {
          id: `${key}#hit#${performance.now()}`,
          key,
          keyArr: query.queryKey as unknown[],
          status: "success",
          startedAt: performance.now(),
          finishedAt: performance.now(),
          durationMs: 0,
          retries: 0,
          fromCache: true,
          networkRequest: false,
          owner,
        };
        try {
          rec.payload = measurePayload(q.data);
        } catch {
          /* ignore */
        }
        pushRecord(rec);
        notify();
      }
    }
  });

  const unsubM = client.getMutationCache().subscribe((event) => {
    if (event.type === "updated" && event.mutation.state.status === "pending") {
      const options = event.mutation.options as { mutationKey?: unknown };
      activeMutationHint = options.mutationKey ? stringifyKey(options.mutationKey) : "mutation";
      setTimeout(() => {
        activeMutationHint = undefined;
      }, 100);
    }
  });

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

  return () => {
    unsubQ();
    unsubM();
    history.pushState = origPush;
    history.replaceState = origReplace;
    window.removeEventListener("popstate", trackRoute);
    if (uninstallSb) uninstallSb();
    attached = false;
  };
}


function captureCallerFrame(): string {
  const stack = new Error().stack ?? "";
  const lines = stack.split("\n").slice(3, 10);
  const app = lines.find((l) => l.includes("/src/") && !l.includes("/query-telemetry/"));
  const match = app?.match(/\/src\/([^:)]+)(?::(\d+))?/);
  return match ? `${match[1]}${match[2] ? `:${match[2]}` : ""}` : "unknown";
}

export function getCurrentRoute(): string {
  return currentRoute;
}
