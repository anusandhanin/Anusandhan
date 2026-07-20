/**
 * Supabase Query Fingerprinting — DEV-only.
 *
 * Monkey-patches `window.fetch` (once) and captures metadata for every
 * PostgREST + RPC request made through `@supabase/supabase-js` without
 * modifying application queries.
 *
 * Everything in this file is imported behind `import.meta.env.DEV` from
 * `attachTelemetry`, so the whole module tree-shakes out of production.
 */

import { getCurrentRoute } from "./collector";
import { notify } from "./events";

export type SupabaseOp =
  | "SELECT"
  | "INSERT"
  | "UPDATE"
  | "UPSERT"
  | "DELETE"
  | "RPC";

export type CostBand = "very-low" | "low" | "medium" | "high" | "very-high";

export interface SupabaseCall {
  id: string;
  at: number;
  route: string;
  feature: string;
  kind: "table" | "rpc";
  target: string;                     // table name or rpc function
  operation: SupabaseOp;
  columns: string[];                  // requested columns (empty when unknown)
  wildcard: boolean;                  // select("*")
  filters: Array<{ column: string; op: string; value: string }>;
  order?: string;
  limit?: number;
  offset?: number;
  range?: { from: number; to: number };
  single: boolean;                    // .single() / .maybeSingle()
  status: number;
  ok: boolean;
  durationMs: number;
  bytes: number;
  rows?: number;
  totalRows?: number;                 // Content-Range total
  costScore: number;
  costBand: CostBand;
  fingerprint: string;                // canonical shape for dedupe
  ownerHint?: string;
}

const MAX = 800;
const calls: SupabaseCall[] = [];
let installed = false;
let supabaseOrigin: string | null = null;

function pushCall(c: SupabaseCall) {
  calls.push(c);
  if (calls.length > MAX) calls.shift();
  notify();
}

export function getSupabaseCalls(): readonly SupabaseCall[] {
  return calls;
}

export function resetSupabaseCalls(): void {
  calls.length = 0;
}

/** Best-effort feature bucket. Mirrors collector.classifyFeature. */
function classifyFeature(target: string, route: string): string {
  const t = target.toLowerCase();
  if (t.startsWith("raman_") || route.startsWith("/raman")) return "Raman";
  if (t.startsWith("nova_")) return "Nova";
  if (t.startsWith("ai_tutor")) return "Tutor";
  if (t.startsWith("reader_") || t.startsWith("pdf_")) return "Reader";
  if (t.startsWith("study_plan")) return "Study Plan";
  if (t.startsWith("admin_") || route.startsWith("/admin")) return "Admin";
  if (t.startsWith("ai_note") || t === "study_notes") return "Notes";
  if (t.startsWith("exam") || t === "user_exam_selection") return "Exam Context";
  if (t === "profiles" || t.startsWith("user_") || t === "student_profile") return "Identity";
  if (t.startsWith("learning_") || t.startsWith("concept") || t.startsWith("user_concept")) return "Learning Intelligence";
  if (t === "mistakes") return "Mistake Book";
  if (t.startsWith("pyq_")) return "PYQs";
  if (t.startsWith("community") || t.startsWith("referral")) return "Community";
  return "General";
}

const FILTER_OPS = new Set([
  "eq", "neq", "gt", "gte", "lt", "lte", "like", "ilike", "match",
  "imatch", "in", "is", "isdistinct", "fts", "plfts", "phfts", "wfts",
  "cs", "cd", "ov", "sl", "sr", "nxr", "nxl", "adj", "not",
]);

function parseFilters(sp: URLSearchParams): Array<{ column: string; op: string; value: string }> {
  const out: Array<{ column: string; op: string; value: string }> = [];
  for (const [k, v] of sp.entries()) {
    if (["select", "order", "limit", "offset", "on_conflict", "columns"].includes(k)) continue;
    const [op] = v.split(".", 1);
    if (op && FILTER_OPS.has(op)) {
      out.push({ column: k, op, value: v.slice(op.length + 1) });
    }
  }
  return out;
}

function parseColumns(select: string | null): { columns: string[]; wildcard: boolean } {
  if (!select) return { columns: [], wildcard: false };
  if (select.trim() === "*") return { columns: [], wildcard: true };
  // Strip embedded resources: `col, other(a,b)` → keep top-level names only.
  const top: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of select) {
    if (ch === "(") { depth++; cur += ch; continue; }
    if (ch === ")") { depth--; cur += ch; continue; }
    if (ch === "," && depth === 0) { if (cur.trim()) top.push(cur.trim()); cur = ""; continue; }
    cur += ch;
  }
  if (cur.trim()) top.push(cur.trim());
  const cols = top.map((c) => c.split("(")[0].split(":").pop()!.trim()).filter(Boolean);
  return { columns: cols, wildcard: cols.includes("*") };
}

function methodToOp(method: string, prefer: string): SupabaseOp {
  const m = method.toUpperCase();
  if (m === "GET") return "SELECT";
  if (m === "DELETE") return "DELETE";
  if (m === "PATCH") return "UPDATE";
  if (m === "PUT") return "UPSERT";
  if (m === "POST") return prefer.includes("resolution=") ? "UPSERT" : "INSERT";
  return "SELECT";
}

function computeCost(row: {
  bytes: number; durationMs: number; rows: number; wildcard: boolean;
}): { score: number; band: CostBand } {
  let s = 0;
  s += row.durationMs;                        // 1 pt / ms
  s += row.bytes / 512;                       // 1 pt / 0.5 KB
  s += row.rows * 0.5;
  if (row.wildcard) s += 25;
  const band: CostBand =
    s < 20 ? "very-low" :
    s < 80 ? "low" :
    s < 250 ? "medium" :
    s < 750 ? "high" : "very-high";
  return { score: Math.round(s), band };
}

function fingerprintOf(c: Pick<SupabaseCall, "kind" | "target" | "operation" | "columns" | "wildcard" | "filters" | "order" | "limit" | "single">): string {
  const cols = c.wildcard ? "*" : (c.columns.length ? c.columns.slice().sort().join(",") : "-");
  const filt = c.filters.map((f) => `${f.column}.${f.op}`).sort().join("&") || "-";
  return `${c.operation} ${c.kind}:${c.target} cols=${cols} filt=${filt}${c.order ? ` order=${c.order}` : ""}${c.limit != null ? ` lim=${c.limit}` : ""}${c.single ? " one" : ""}`;
}

function captureOwnerHint(): string | undefined {
  const stack = new Error().stack ?? "";
  const line = stack.split("\n").find(
    (l) =>
      l.includes("/src/") &&
      !l.includes("/query-telemetry/") &&
      !l.includes("supabase-js") &&
      !l.includes("PostgrestBuilder"),
  );
  const m = line?.match(/\/src\/([^:)]+)(?::(\d+))?/);
  return m ? `${m[1]}${m[2] ? `:${m[2]}` : ""}` : undefined;
}

function detectSupabaseOrigin(): string | null {
  try {
    const url =
      (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_SUPABASE_URL;
    if (url) return new URL(url).origin;
  } catch { /* ignore */ }
  return null;
}

/**
 * Patch window.fetch to record PostgREST calls. Idempotent + DEV-only.
 * Returns a teardown that restores the original fetch.
 */
export function installSupabaseFingerprinting(): () => void {
  if (installed || typeof window === "undefined") return () => { /* noop */ };
  supabaseOrigin = detectSupabaseOrigin();
  const origFetch = window.fetch.bind(window);
  installed = true;

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let urlStr: string;
    let method = init?.method ?? "GET";
    let headers: Headers;
    try {
      if (input instanceof Request) {
        urlStr = input.url;
        method = init?.method ?? input.method;
        headers = new Headers(input.headers);
      } else {
        urlStr = typeof input === "string" ? input : input.toString();
        headers = new Headers(init?.headers ?? {});
      }
    } catch {
      return origFetch(input as RequestInfo, init);
    }

    const isSupabase =
      (supabaseOrigin && urlStr.startsWith(supabaseOrigin) && urlStr.includes("/rest/v1/")) ||
      /\/rest\/v1\//.test(urlStr);
    if (!isSupabase) return origFetch(input as RequestInfo, init);

    const ownerHint = captureOwnerHint();
    const started = performance.now();
    let response: Response;
    try {
      response = await origFetch(input as RequestInfo, init);
    } catch (err) {
      const dur = performance.now() - started;
      recordFromUrl(urlStr, method, headers, init, dur, 0, false, 0, undefined, ownerHint);
      throw err;
    }
    const dur = performance.now() - started;
    let bytes = 0;
    const cl = response.headers.get("content-length");
    if (cl) bytes = Number(cl) || 0;
    const range = response.headers.get("content-range");
    let totalRows: number | undefined;
    let rows: number | undefined;
    if (range) {
      // "0-9/247" or "*/0"
      const m = range.match(/(\d+)-(\d+)\/(\d+|\*)/);
      if (m) {
        rows = Number(m[2]) - Number(m[1]) + 1;
        totalRows = m[3] === "*" ? undefined : Number(m[3]);
      }
    }
    if (!bytes) {
      try {
        const clone = response.clone();
        const text = await clone.text();
        bytes = text.length;
        if (rows == null) {
          try {
            const j = JSON.parse(text);
            if (Array.isArray(j)) rows = j.length;
            else if (j && typeof j === "object") rows = 1;
          } catch { /* ignore */ }
        }
      } catch { /* ignore */ }
    }
    recordFromUrl(urlStr, method, headers, init, dur, response.status, response.ok, bytes, rows, ownerHint, totalRows);
    return response;
  };

  return () => {
    if (!installed) return;
    window.fetch = origFetch;
    installed = false;
  };
}

function recordFromUrl(
  urlStr: string,
  method: string,
  headers: Headers,
  init: RequestInit | undefined,
  durationMs: number,
  status: number,
  ok: boolean,
  bytes: number,
  rows: number | undefined,
  ownerHint: string | undefined,
  totalRows?: number,
) {
  let url: URL;
  try { url = new URL(urlStr, window.location.origin); } catch { return; }
  const path = url.pathname;
  const idx = path.indexOf("/rest/v1/");
  if (idx < 0) return;
  const rest = path.slice(idx + "/rest/v1/".length);
  const isRpc = rest.startsWith("rpc/");
  const target = isRpc ? rest.slice(4) : rest.split("/")[0];
  if (!target) return;

  const prefer = headers.get("prefer") ?? "";
  const accept = headers.get("accept") ?? "";
  const single =
    accept.includes("application/vnd.pgrst.object+json") ||
    accept.includes("vnd.pgrst.object");
  const rangeHdr = headers.get("range");
  let rangeVal: { from: number; to: number } | undefined;
  if (rangeHdr) {
    const m = rangeHdr.match(/(\d+)-(\d+)/);
    if (m) rangeVal = { from: Number(m[1]), to: Number(m[2]) };
  }

  const sp = url.searchParams;
  const operation: SupabaseOp = isRpc ? "RPC" : methodToOp(method, prefer);
  const { columns, wildcard } = parseColumns(sp.get("select"));
  const filters = parseFilters(sp);
  const order = sp.get("order") ?? undefined;
  const limit = sp.get("limit") ? Number(sp.get("limit")) : undefined;
  const offset = sp.get("offset") ? Number(sp.get("offset")) : undefined;

  const route = getCurrentRoute();
  const feature = classifyFeature(target, route);
  const kind: "table" | "rpc" = isRpc ? "rpc" : "table";
  const partial: Pick<SupabaseCall, "kind" | "target" | "operation" | "columns" | "wildcard" | "filters" | "order" | "limit" | "single"> = {
    kind, target, operation, columns, wildcard, filters, order, limit, single,
  };
  const { score, band } = computeCost({ bytes, durationMs, rows: rows ?? 0, wildcard });

  // Suppress init noise (unused): reserved for future upsert body inspection.
  void init;

  pushCall({
    id: `sb-${performance.now().toFixed(2)}-${Math.random().toString(36).slice(2, 6)}`,
    at: Date.now(),
    route,
    feature,
    kind,
    target,
    operation,
    columns,
    wildcard,
    filters,
    order,
    limit,
    offset,
    range: rangeVal,
    single,
    status,
    ok,
    durationMs,
    bytes,
    rows,
    totalRows,
    costScore: score,
    costBand: band,
    fingerprint: fingerprintOf(partial),
    ownerHint,
  });
}

/* ============================== Aggregations ============================== */

export interface TargetSummary {
  target: string;
  kind: "table" | "rpc";
  operations: Record<SupabaseOp, number>;
  calls: number;
  reads: number;
  writes: number;
  bytes: number;
  rows: number;
  totalDurationMs: number;
  avgDurationMs: number;
  costScore: number;
  columnsRequested: Set<string>;
  wildcardCalls: number;
  routes: Set<string>;
  features: Set<string>;
}

export interface RouteDbSummary {
  route: string;
  reads: number;
  writes: number;
  calls: number;
  bytes: number;
  costScore: number;
  band: CostBand;
  topTargets: Array<{ target: string; calls: number }>;
}

export interface NPlusOneFinding {
  route: string;
  target: string;
  operation: SupabaseOp;
  fingerprint: string;
  count: number;
  windowMs: number;
  totalBytes: number;
  totalDurationMs: number;
  distinctFilterValues: number;
}

export interface DuplicateOwnerFinding {
  fingerprint: string;
  owners: string[];
  count: number;
}

export interface ColumnUsageFinding {
  target: string;
  requested: string[];
  wildcardCalls: number;
  totalCalls: number;
}

export interface SupabaseSuggestion {
  id: string;
  severity: "info" | "warn" | "error";
  message: string;
  target?: string;
  fingerprint?: string;
}

export interface SupabaseOverview {
  totalCalls: number;
  reads: number;
  writes: number;
  rpcs: number;
  bytes: number;
  rows: number;
  avgDurationMs: number;
  estimatedCost: number;
  readWriteRatio: number;
}

const WRITE_OPS: SupabaseOp[] = ["INSERT", "UPDATE", "UPSERT", "DELETE"];

export function computeSupabaseOverview(): SupabaseOverview {
  const reads = calls.filter((c) => c.operation === "SELECT").length;
  const writes = calls.filter((c) => (WRITE_OPS as string[]).includes(c.operation)).length;
  const rpcs = calls.filter((c) => c.operation === "RPC").length;
  const bytes = calls.reduce((s, c) => s + c.bytes, 0);
  const rows = calls.reduce((s, c) => s + (c.rows ?? 0), 0);
  const dur = calls.reduce((s, c) => s + c.durationMs, 0);
  const cost = calls.reduce((s, c) => s + c.costScore, 0);
  return {
    totalCalls: calls.length,
    reads,
    writes,
    rpcs,
    bytes,
    rows,
    avgDurationMs: calls.length ? dur / calls.length : 0,
    estimatedCost: cost,
    readWriteRatio: writes ? reads / writes : reads,
  };
}

export function summarizeByTarget(): TargetSummary[] {
  const map = new Map<string, TargetSummary>();
  for (const c of calls) {
    const k = `${c.kind}:${c.target}`;
    let s = map.get(k);
    if (!s) {
      s = {
        target: c.target, kind: c.kind,
        operations: { SELECT: 0, INSERT: 0, UPDATE: 0, UPSERT: 0, DELETE: 0, RPC: 0 },
        calls: 0, reads: 0, writes: 0, bytes: 0, rows: 0,
        totalDurationMs: 0, avgDurationMs: 0, costScore: 0,
        columnsRequested: new Set(), wildcardCalls: 0,
        routes: new Set(), features: new Set(),
      };
      map.set(k, s);
    }
    s.calls++;
    s.operations[c.operation]++;
    if (c.operation === "SELECT" || c.operation === "RPC") s.reads++;
    if ((WRITE_OPS as string[]).includes(c.operation)) s.writes++;
    s.bytes += c.bytes;
    s.rows += c.rows ?? 0;
    s.totalDurationMs += c.durationMs;
    s.costScore += c.costScore;
    if (c.wildcard) s.wildcardCalls++;
    for (const col of c.columns) s.columnsRequested.add(col);
    s.routes.add(c.route);
    s.features.add(c.feature);
  }
  for (const s of map.values()) s.avgDurationMs = s.calls ? s.totalDurationMs / s.calls : 0;
  return Array.from(map.values()).sort((a, b) => b.calls - a.calls);
}

export function summarizeByRoute(): RouteDbSummary[] {
  const map = new Map<string, { reads: number; writes: number; calls: number; bytes: number; cost: number; targets: Map<string, number> }>();
  for (const c of calls) {
    let s = map.get(c.route);
    if (!s) { s = { reads: 0, writes: 0, calls: 0, bytes: 0, cost: 0, targets: new Map() }; map.set(c.route, s); }
    s.calls++;
    if (c.operation === "SELECT" || c.operation === "RPC") s.reads++;
    if ((WRITE_OPS as string[]).includes(c.operation)) s.writes++;
    s.bytes += c.bytes;
    s.cost += c.costScore;
    s.targets.set(c.target, (s.targets.get(c.target) ?? 0) + 1);
  }
  return Array.from(map.entries()).map(([route, s]) => {
    const cost = s.cost;
    const band: CostBand =
      cost < 100 ? "very-low" :
      cost < 400 ? "low" :
      cost < 1200 ? "medium" :
      cost < 3000 ? "high" : "very-high";
    return {
      route, reads: s.reads, writes: s.writes, calls: s.calls,
      bytes: s.bytes, costScore: cost, band,
      topTargets: Array.from(s.targets.entries())
        .sort((a, b) => b[1] - a[1]).slice(0, 5)
        .map(([target, calls]) => ({ target, calls })),
    };
  }).sort((a, b) => b.costScore - a.costScore);
}

export function summarizeByFeature(): Array<{ feature: string; calls: number; bytes: number; cost: number }> {
  const map = new Map<string, { calls: number; bytes: number; cost: number }>();
  for (const c of calls) {
    let s = map.get(c.feature);
    if (!s) { s = { calls: 0, bytes: 0, cost: 0 }; map.set(c.feature, s); }
    s.calls++;
    s.bytes += c.bytes;
    s.cost += c.costScore;
  }
  return Array.from(map.entries())
    .map(([feature, s]) => ({ feature, ...s }))
    .sort((a, b) => b.cost - a.cost);
}

export function slowest(limit = 10): SupabaseCall[] {
  return calls.slice().sort((a, b) => b.durationMs - a.durationMs).slice(0, limit);
}
export function largest(limit = 10): SupabaseCall[] {
  return calls.slice().sort((a, b) => b.bytes - a.bytes).slice(0, limit);
}
export function costliest(limit = 10): SupabaseCall[] {
  return calls.slice().sort((a, b) => b.costScore - a.costScore).slice(0, limit);
}
export function mostFrequent(limit = 10): Array<{ fingerprint: string; count: number; target: string; operation: SupabaseOp }> {
  const map = new Map<string, { count: number; target: string; operation: SupabaseOp }>();
  for (const c of calls) {
    const s = map.get(c.fingerprint) ?? { count: 0, target: c.target, operation: c.operation };
    s.count++;
    map.set(c.fingerprint, s);
  }
  return Array.from(map.entries())
    .map(([fingerprint, s]) => ({ fingerprint, ...s }))
    .sort((a, b) => b.count - a.count).slice(0, limit);
}

/** N+1: same fingerprint fired ≥ 5× within a 3s window on the same route. */
export function detectNPlusOne(windowMs = 3000, threshold = 5): NPlusOneFinding[] {
  const groups = new Map<string, SupabaseCall[]>();
  for (const c of calls) {
    const key = `${c.route}|${c.fingerprint}`;
    const arr = groups.get(key) ?? [];
    arr.push(c);
    groups.set(key, arr);
  }
  const findings: NPlusOneFinding[] = [];
  for (const [key, arr] of groups) {
    if (arr.length < threshold) continue;
    arr.sort((a, b) => a.at - b.at);
    // Sliding window
    let bestCount = 0;
    let l = 0;
    for (let r = 0; r < arr.length; r++) {
      while (arr[r].at - arr[l].at > windowMs) l++;
      bestCount = Math.max(bestCount, r - l + 1);
    }
    if (bestCount < threshold) continue;
    const [route, fingerprint] = key.split("|");
    const distinctValues = new Set(arr.map((c) => c.filters.map((f) => f.value).join("|"))).size;
    findings.push({
      route, target: arr[0].target, operation: arr[0].operation, fingerprint,
      count: bestCount, windowMs,
      totalBytes: arr.reduce((s, c) => s + c.bytes, 0),
      totalDurationMs: arr.reduce((s, c) => s + c.durationMs, 0),
      distinctFilterValues: distinctValues,
    });
  }
  return findings.sort((a, b) => b.count - a.count);
}

/** Same fingerprint issued by ≥2 distinct owner hints. */
export function detectDuplicateOwners(): DuplicateOwnerFinding[] {
  const map = new Map<string, Map<string, number>>();
  for (const c of calls) {
    if (!c.ownerHint) continue;
    const owners = map.get(c.fingerprint) ?? new Map();
    owners.set(c.ownerHint, (owners.get(c.ownerHint) ?? 0) + 1);
    map.set(c.fingerprint, owners);
  }
  const out: DuplicateOwnerFinding[] = [];
  for (const [fingerprint, owners] of map) {
    if (owners.size < 2) continue;
    let count = 0;
    for (const n of owners.values()) count += n;
    out.push({ fingerprint, owners: Array.from(owners.keys()), count });
  }
  return out.sort((a, b) => b.count - a.count);
}

export function columnUsage(): ColumnUsageFinding[] {
  const targets = summarizeByTarget();
  return targets
    .filter((t) => t.kind === "table")
    .map((t) => ({
      target: t.target,
      requested: Array.from(t.columnsRequested).sort(),
      wildcardCalls: t.wildcardCalls,
      totalCalls: t.calls,
    }));
}

export function computeSupabaseSuggestions(): SupabaseSuggestion[] {
  const out: SupabaseSuggestion[] = [];
  for (const t of summarizeByTarget()) {
    if (t.wildcardCalls > 0) {
      out.push({
        id: `wildcard:${t.target}`, severity: "warn", target: t.target,
        message: `select("*") on ${t.target} — narrow to the columns actually used (${t.wildcardCalls}/${t.calls} calls).`,
      });
    }
    if (t.kind === "table" && t.columnsRequested.size >= 12) {
      out.push({
        id: `wide:${t.target}`, severity: "info", target: t.target,
        message: `Wide select on ${t.target}: ${t.columnsRequested.size} columns requested. Consider a lean shape for list views.`,
      });
    }
    if (t.calls >= 25) {
      out.push({
        id: `hot:${t.target}`, severity: "info", target: t.target,
        message: `Hot target ${t.target}: ${t.calls} calls — cache with React Query or hoist a shared fetcher.`,
      });
    }
  }
  for (const n of detectNPlusOne()) {
    out.push({
      id: `n1:${n.route}:${n.fingerprint}`, severity: "error", fingerprint: n.fingerprint,
      message: `Possible N+1 on ${n.route}: ${n.count}× ${n.operation} ${n.target} within ${n.windowMs}ms (${n.distinctFilterValues} distinct filters). Prefer .in() or a joined select.`,
    });
  }
  for (const d of detectDuplicateOwners()) {
    out.push({
      id: `dup:${d.fingerprint}`, severity: "warn", fingerprint: d.fingerprint,
      message: `Duplicate query issued by ${d.owners.length} owners — hoist into a shared hook.`,
    });
  }
  const freq = mostFrequent(3).filter((f) => f.count >= 10);
  for (const f of freq) {
    out.push({
      id: `freq:${f.fingerprint}`, severity: "info", fingerprint: f.fingerprint,
      message: `Frequent query (${f.count}×): ${f.operation} ${f.target} — verify staleTime and invalidation scope.`,
    });
  }
  return out;
}
