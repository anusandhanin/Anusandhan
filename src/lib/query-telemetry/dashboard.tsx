/**
 * Query Telemetry — floating dev dashboard (V2 + V3 intelligence layer).
 *
 * DEV-only. Parent import is gated behind `import.meta.env.DEV`.
 *
 * Tabs: Overview · Queries · Ownership · Waterfall · Invalidations ·
 * Payload · Routes · Heatmap · Route Health · Budgets · Suggestions ·
 * Compare · Trends · Lifecycle · Fingerprints.
 */
import { useEffect, useMemo, useState } from "react";
import {
  aggregateByKey,
  computeHeatMap,
  computeOverview,
  computeRouteSummaries,
  computeWaterfall,
  exportCSV,
  exportJSON,
  exportMarkdown,
  getInvalidations,
  resetTelemetry,
  subscribe,
  type QueryAggregate,
} from ".";
import {
  computeRouteScores,
  detectAllViolations,
  getBudgets,
  setBudgets,
  resetBudgets,
  type Violation,
  computeSuggestions,
  getCompareSet,
  getTrendPoints,
  persistCurrentSession,
  clearHistory,
  detectRegressions,
  detectRouteRegressions,
  computeLifecycle,
  fingerprintKey,
  formatFingerprint,
  exportHTMLReport,
  exportPerformanceSummary,
} from ".";
import {
  columnUsage,
  computeSupabaseOverview,
  computeSupabaseSuggestions,
  costliest,
  detectDuplicateOwners,
  detectNPlusOne,
  getSupabaseCalls,
  largest,
  mostFrequent,
  resetSupabaseCalls,
  slowest,
  summarizeByFeature,
  summarizeByRoute,
  summarizeByTarget,
} from "./supabase-fingerprint";


type Tab =
  | "overview"
  | "queries"
  | "ownership"
  | "waterfall"
  | "invalidations"
  | "payload"
  | "routes"
  | "heatmap"
  | "health"
  | "budgets"
  | "suggestions"
  | "compare"
  | "trends"
  | "lifecycle"
  | "fingerprints"
  | "database";

const TABS: Tab[] = [
  "overview", "queries", "ownership", "waterfall", "invalidations", "payload",
  "routes", "heatmap", "health", "budgets", "suggestions", "compare",
  "trends", "lifecycle", "fingerprints", "database",
];


/* -------------------- pinned key persistence -------------------- */
const PIN_KEY = "qt.v3.pinned";
function loadPinned(): Set<string> {
  if (typeof localStorage === "undefined") return new Set();
  try { return new Set(JSON.parse(localStorage.getItem(PIN_KEY) ?? "[]")); } catch { return new Set(); }
}
function savePinned(s: Set<string>) {
  if (typeof localStorage === "undefined") return;
  try { localStorage.setItem(PIN_KEY, JSON.stringify(Array.from(s))); } catch { /* ignore */ }
}

export function TelemetryDashboard() {
  const [, setTick] = useState(0);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const [pinned, setPinned] = useState<Set<string>>(loadPinned);

  useEffect(() => {
    const unsub = subscribe(() => setTick((n) => n + 1));
    const t = setInterval(() => setTick((n) => n + 1), 2000);
    // Persist session snapshot every 15s so trends survive reloads.
    const p = setInterval(() => { try { persistCurrentSession(); } catch { /* ignore */ } }, 15000);
    return () => { unsub(); clearInterval(t); clearInterval(p); };
  }, []);

  const overview = useMemo(() => computeOverview(), [tab, open]);
  const violationCount = useMemo(() => detectAllViolations().length, [tab, open]);

  const togglePin = (key: string) => {
    setPinned((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      savePinned(next);
      return next;
    });
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        style={{ ...panelBase, padding: "6px 12px", cursor: "pointer", display: "flex", gap: 10, alignItems: "center" }}
        aria-label="Open Query Telemetry"
      >
        <span style={{ fontWeight: 600 }}>QT · {overview.networkRequests}n</span>
        <span style={{ opacity: 0.7 }}>{(overview.cacheHitRate * 100).toFixed(0)}% hit</span>
        <span style={{ opacity: 0.55 }}>{fmtBytes(overview.totalBytes)}</span>
        {violationCount > 0 && (
          <span style={{ background: "#ef4444", color: "white", borderRadius: 99, padding: "0 6px", fontSize: 10 }}>
            {violationCount}
          </span>
        )}
      </button>
    );
  }

  return (
    <div style={{ ...panelBase, width: 640, maxHeight: "78vh", display: "flex", flexDirection: "column", padding: 0, overflow: "hidden" }}>
      <div style={header}>
        <strong>Query Telemetry <span style={{ opacity: 0.5, fontWeight: 400 }}>V3</span></strong>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button style={btn} onClick={() => exportHTMLReport()}>HTML</button>
          <button style={btn} onClick={() => exportPerformanceSummary()}>Summary</button>
          <button style={btn} onClick={() => exportJSON()}>JSON</button>
          <button style={btn} onClick={() => exportCSV()}>CSV</button>
          <button style={btn} onClick={() => exportMarkdown()}>MD</button>
          <button style={btn} onClick={() => { persistCurrentSession(); setTick((n) => n + 1); }}>Snap</button>
          <button style={btn} onClick={() => { resetTelemetry(); setTick((n) => n + 1); }}>Clear</button>
          <button style={btn} onClick={() => setOpen(false)}>×</button>
        </div>
      </div>

      <div style={tabs}>
        {TABS.map((t) => (
          <button key={t} style={{ ...tabBtn, ...(tab === t ? tabBtnActive : {}) }} onClick={() => setTab(t)}>
            {t}
            {t === "budgets" && violationCount > 0 && (
              <span style={{ marginLeft: 4, background: "#ef4444", color: "white", borderRadius: 99, padding: "0 4px", fontSize: 9 }}>
                {violationCount}
              </span>
            )}
          </button>
        ))}
      </div>

      <div style={body}>
        {tab === "overview" && <OverviewTab />}
        {tab === "queries" && <QueriesTab pinned={pinned} togglePin={togglePin} />}
        {tab === "ownership" && <OwnershipTab />}
        {tab === "waterfall" && <WaterfallTab />}
        {tab === "invalidations" && <InvalidationsTab />}
        {tab === "payload" && <PayloadTab />}
        {tab === "routes" && <RoutesTab />}
        {tab === "heatmap" && <HeatmapTab />}
        {tab === "health" && <HealthTab />}
        {tab === "budgets" && <BudgetsTab />}
        {tab === "suggestions" && <SuggestionsTab />}
        {tab === "compare" && <CompareTab />}
        {tab === "trends" && <TrendsTab />}
        {tab === "lifecycle" && <LifecycleTab />}
        {tab === "fingerprints" && <FingerprintsTab />}
        {tab === "database" && <DatabaseTab />}
      </div>
    </div>
  );
}

/* ============================== V2 tabs (unchanged behavior) ============================== */

function OverviewTab() {
  const o = computeOverview();
  const v = detectAllViolations();
  const errs = v.filter((x) => x.severity === "error").length;
  return (
    <div style={grid2}>
      <Metric label="Cache hit rate" value={`${(o.cacheHitRate * 100).toFixed(0)}%`} />
      <Metric label="Network requests" value={String(o.networkRequests)} />
      <Metric label="Estimated DB cost" value={o.estimatedDbCost.toLocaleString()} />
      <Metric label="Avg payload" value={fmtBytes(o.avgBytes)} />
      <Metric label="Avg duration" value={`${o.avgDurationMs.toFixed(0)}ms`} />
      <Metric label="Duplicate-owner queries" value={String(o.duplicateOwners)} />
      <Metric label="Total events" value={String(o.totalQueries)} />
      <Metric label="Transferred" value={fmtBytes(o.totalBytes)} />
      <Metric label="Budget violations" value={`${v.length} (${errs} err)`} />
    </div>
  );
}

function QueriesTab({ pinned, togglePin }: { pinned: Set<string>; togglePin: (k: string) => void }) {
  const [q, setQ] = useState("");
  const [routeFilter, setRouteFilter] = useState("");
  const [featureFilter, setFeatureFilter] = useState("");
  const [hookFilter, setHookFilter] = useState("");
  const [onlyViolations, setOnlyViolations] = useState(false);
  const [collapse, setCollapse] = useState(true);
  const violations = useMemo(() => new Set(detectAllViolations().map((v) => v.subject)), [q, routeFilter, featureFilter, hookFilter, onlyViolations]);

  const all = useMemo(() => aggregateByKey(), [q, routeFilter, featureFilter, hookFilter, onlyViolations]);
  const features = useMemo(() => Array.from(new Set(all.map((a) => a.feature))).sort(), [all]);
  const hooks = useMemo(() => Array.from(new Set(all.flatMap((a) => Array.from(a.hooks)))).sort(), [all]);
  const routes = useMemo(() => Array.from(new Set(all.flatMap((a) => Array.from(a.routes)))).sort(), [all]);

  let rows = all.filter((r) => {
    if (q && !r.key.toLowerCase().includes(q.toLowerCase())) return false;
    if (routeFilter && !r.routes.has(routeFilter)) return false;
    if (featureFilter && r.feature !== featureFilter) return false;
    if (hookFilter && !r.hooks.has(hookFilter)) return false;
    if (onlyViolations && !violations.has(r.key)) return false;
    return true;
  });
  rows.sort((a, b) => {
    const pa = pinned.has(a.key) ? 1 : 0;
    const pb = pinned.has(b.key) ? 1 : 0;
    if (pa !== pb) return pb - pa;
    return b.dbCost - a.dbCost;
  });
  if (collapse) {
    // aggregateByKey already collapses; keep for parity + explicit UX toggle.
    rows = rows.slice(0, 80);
  }

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        <input placeholder="Search key…" value={q} onChange={(e) => setQ(e.target.value)} style={input} />
        <select value={routeFilter} onChange={(e) => setRouteFilter(e.target.value)} style={input}>
          <option value="">All routes</option>
          {routes.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        <select value={featureFilter} onChange={(e) => setFeatureFilter(e.target.value)} style={input}>
          <option value="">All features</option>
          {features.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <select value={hookFilter} onChange={(e) => setHookFilter(e.target.value)} style={input}>
          <option value="">All hooks</option>
          {hooks.map((h) => <option key={h} value={h}>{h}</option>)}
        </select>
        <label style={{ display: "flex", gap: 4, alignItems: "center" }}>
          <input type="checkbox" checked={onlyViolations} onChange={(e) => setOnlyViolations(e.target.checked)} />
          Violations only
        </label>
        <label style={{ display: "flex", gap: 4, alignItems: "center" }}>
          <input type="checkbox" checked={collapse} onChange={(e) => setCollapse(e.target.checked)} />
          Collapse
        </label>
      </div>
      <table style={table}>
        <thead>
          <tr>
            <th style={th}>★</th>
            <th style={th}>Key</th>
            <th style={th}>Hook</th>
            <th style={thNum}>Rows</th>
            <th style={thNum}>KB</th>
            <th style={thNum}>ms</th>
            <th style={thNum}>Hits</th>
            <th style={thNum}>Retries</th>
            <th style={thNum}>Cost</th>
            <th style={thNum}>!</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} style={violations.has(r.key) ? { background: "rgba(239,68,68,0.06)" } : undefined}>
              <td style={td}>
                <button style={{ ...btn, padding: "0 4px" }} onClick={() => togglePin(r.key)}>{pinned.has(r.key) ? "★" : "☆"}</button>
              </td>
              <td style={td} title={r.key}>{trunc(r.key, 32)}</td>
              <td style={td}>{Array.from(r.hooks).join(", ") || "—"}</td>
              <td style={tdNum}>{r.totalRows}</td>
              <td style={tdNum}>{(r.avgBytes / 1024).toFixed(1)}</td>
              <td style={tdNum}>{r.avgDurationMs.toFixed(0)}</td>
              <td style={tdNum}>{r.cacheHits}</td>
              <td style={tdNum}>{r.retries}</td>
              <td style={tdNum}>{r.dbCost.toLocaleString()}</td>
              <td style={tdNum}>{violations.has(r.key) ? "⚠" : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OwnershipTab() {
  const rows = useMemo(() => aggregateByKey().filter((a) => a.owners.size > 1 || a.hooks.size > 1).sort((a, b) => b.owners.size - a.owners.size), []);
  if (rows.length === 0) return <Empty label="No duplicated owners. Every query has a single owning component." />;
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {rows.map((r) => (
        <div key={r.key} style={card}>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>{r.key}</div>
          <div style={{ opacity: 0.75, fontSize: 10 }}><b>{r.owners.size} owners</b> — should be shared via a hook</div>
          <div style={{ marginTop: 4 }}>Components: {Array.from(r.owners).join(", ") || "—"}</div>
          <div>Hooks: {Array.from(r.hooks).join(", ") || "—"}</div>
          <div>Routes: {Array.from(r.routes).join(", ") || "—"}</div>
        </div>
      ))}
    </div>
  );
}

function WaterfallTab() {
  const entries = useMemo(() => computeWaterfall(undefined, 60), []);
  if (entries.length === 0) return <Empty label="No completed queries yet." />;
  const t0 = entries[0].startedAt;
  const maxDur = Math.max(...entries.map((e) => e.startedAt - t0 + e.durationMs), 1);
  return (
    <div style={{ display: "grid", gap: 2 }}>
      {entries.map((e, i) => {
        const offset = ((e.startedAt - t0) / maxDur) * 100;
        const width = Math.max(1, (e.durationMs / maxDur) * 100);
        return (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "160px 1fr 60px", gap: 6, alignItems: "center" }}>
            <span style={{ fontSize: 10, opacity: 0.8 }} title={e.key}>{trunc(e.key, 22)}</span>
            <div style={{ position: "relative", background: "rgba(148,163,184,0.15)", height: 10, borderRadius: 3 }}>
              <div style={{
                position: "absolute", left: `${offset}%`, width: `${width}%`, height: "100%",
                background: e.fromCache ? "#22c55e" : e.status === "error" ? "#ef4444" : "#60a5fa",
                borderRadius: 3,
              }} title={`${e.durationMs.toFixed(0)}ms · ${e.owner}`} />
            </div>
            <span style={{ fontSize: 10, textAlign: "right", opacity: 0.7 }}>{e.durationMs.toFixed(0)}ms</span>
          </div>
        );
      })}
    </div>
  );
}

function InvalidationsTab() {
  const invs = getInvalidations().slice(-40).reverse();
  if (invs.length === 0) return <Empty label="No invalidations yet." />;
  return (
    <div style={{ display: "grid", gap: 6 }}>
      {invs.map((i, idx) => (
        <div key={idx} style={card}>
          <div style={{ fontWeight: 600 }}>{i.key}</div>
          <div style={{ opacity: 0.7, fontSize: 10 }}>
            {new Date(i.at).toLocaleTimeString()} · source: {i.source}{i.mutation ? ` · mutation: ${i.mutation}` : ""}
          </div>
        </div>
      ))}
    </div>
  );
}

function PayloadTab() {
  const rows = useMemo(() => aggregateByKey().sort((a, b) => b.avgBytes - a.avgBytes).slice(0, 30), []);
  return (
    <table style={table}>
      <thead><tr><th style={th}>Key</th><th style={thNum}>Rows</th><th style={thNum}>Avg KB</th><th style={thNum}>Total KB</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <td style={td}>{trunc(r.key, 40)}</td>
            <td style={tdNum}>{r.totalRows}</td>
            <td style={tdNum}>{(r.avgBytes / 1024).toFixed(2)}</td>
            <td style={tdNum}>{(r.totalBytes / 1024).toFixed(1)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RoutesTab() {
  const rows = computeRouteSummaries();
  return (
    <table style={table}>
      <thead><tr><th style={th}>Route</th><th style={thNum}>Queries</th><th style={thNum}>Payload</th><th style={thNum}>DB Cost</th><th style={thNum}>Blocking ms</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.route}>
            <td style={td}>{r.route}</td>
            <td style={tdNum}>{r.queries}</td>
            <td style={tdNum}>{fmtBytes(r.totalBytes)}</td>
            <td style={tdNum}>{r.dbCost.toLocaleString()}</td>
            <td style={tdNum}>{r.blockingMs.toFixed(0)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function HeatmapTab() {
  const h = useMemo(() => computeHeatMap(6), []);
  const sections: Array<[string, QueryAggregate[], (a: QueryAggregate) => string]> = [
    ["Slowest", h.slowest, (a) => `${a.avgDurationMs.toFixed(0)}ms`],
    ["Largest payload", h.largestPayload, (a) => `${(a.avgBytes / 1024).toFixed(1)} KB`],
    ["Most rows", h.mostRows, (a) => `${a.totalRows} rows`],
    ["Highest DB cost", h.costliest, (a) => a.dbCost.toLocaleString()],
    ["Most owners (should share)", h.mostDuplicateOwners, (a) => `${a.owners.size} owners`],
    ["Most invalidations", h.mostInvalidations, (a) => `${a.invalidations}×`],
    ["Most refetches", h.mostRefetches, (a) => `${a.refetches}×`],
    ["Most cache misses", h.mostCacheMisses, (a) => `${a.network}×`],
  ];
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {sections.map(([label, arr, fmt]) => (
        <div key={label}>
          <div style={{ fontWeight: 600, marginBottom: 4, opacity: 0.9 }}>{label}</div>
          {arr.length === 0 ? <div style={{ opacity: 0.5, fontSize: 10 }}>—</div> : (
            <div style={{ display: "grid", gap: 2 }}>
              {arr.map((a) => (
                <div key={a.key} style={{ display: "flex", justifyContent: "space-between", fontSize: 10 }}>
                  <span style={{ opacity: 0.85 }}>{trunc(a.key, 42)}</span>
                  <span style={{ opacity: 0.7 }}>{fmt(a)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ============================== V3 tabs ============================== */

function HealthTab() {
  const scores = useMemo(() => computeRouteScores(), []);
  if (scores.length === 0) return <Empty label="Visit routes to gather health data." />;
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {scores.map((s) => (
        <div key={s.route} style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={{ fontWeight: 600 }}>{s.route}</div>
            <div>
              <span style={{ ...scoreBadge(s.score), marginRight: 6 }}>{s.score}/100</span>
              <span style={{ opacity: 0.7, fontSize: 10 }}>{s.grade}</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, fontSize: 10, opacity: 0.75, marginTop: 4, flexWrap: "wrap" }}>
            <span>{s.queries} queries</span>
            <span>{(s.payloadBytes / 1024).toFixed(1)} KB</span>
            <span>{(s.cacheHitRate * 100).toFixed(0)}% hit</span>
            <span>DB {s.dbCost.toLocaleString()}</span>
            <span>{s.duplicateOwners} dup</span>
            <span>{s.refetches} refetch</span>
            <span>{s.violations} viol</span>
          </div>
          {s.slowestKey && (
            <div style={{ fontSize: 10, opacity: 0.7, marginTop: 4 }}>
              Slowest: <code>{trunc(s.slowestKey, 40)}</code> ({s.slowestMs.toFixed(0)}ms)
            </div>
          )}
          {s.reasons.length > 0 && (
            <ul style={{ margin: "6px 0 0 16px", padding: 0, fontSize: 10, opacity: 0.85 }}>
              {s.reasons.slice(0, 4).map((r, i) => (
                <li key={i}>−{r.lostPoints} · {r.label}</li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

function BudgetsTab() {
  const [, setTick] = useState(0);
  const b = getBudgets();
  const [violations, setViolations] = useState<Violation[]>(() => detectAllViolations());
  useEffect(() => {
    const id = setInterval(() => setViolations(detectAllViolations()), 1500);
    return () => clearInterval(id);
  }, []);

  const fields: Array<{ key: keyof typeof b; label: string; step?: number }> = [
    { key: "durationMs", label: "Duration (ms)", step: 100 },
    { key: "payloadBytes", label: "Payload (bytes)", step: 1024 },
    { key: "rows", label: "Rows", step: 50 },
    { key: "dbCost", label: "DB cost", step: 5000 },
    { key: "retries", label: "Retries", step: 1 },
    { key: "duplicateOwners", label: "Duplicate owners", step: 1 },
    { key: "refetches", label: "Refetches", step: 1 },
    { key: "invalidations", label: "Invalidations", step: 1 },
    { key: "blockingMs", label: "Blocking ms/route", step: 100 },
    { key: "blockingQueries", label: "Blocking queries/route", step: 1 },
    { key: "minCacheHitRate", label: "Min cache-hit rate", step: 0.05 },
  ];

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={card}>
        <div style={{ fontWeight: 600, marginBottom: 6 }}>Budgets</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
          {fields.map((f) => (
            <label key={f.key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
              <span style={{ opacity: 0.75 }}>{f.label}</span>
              <input
                type="number"
                step={f.step}
                value={b[f.key] as number}
                onChange={(e) => { setBudgets({ [f.key]: Number(e.target.value) } as Partial<typeof b>); setTick((n) => n + 1); }}
                style={{ ...input, width: 100, textAlign: "right" }}
              />
            </label>
          ))}
        </div>
        <div style={{ marginTop: 8 }}>
          <button style={btn} onClick={() => { resetBudgets(); setTick((n) => n + 1); }}>Reset defaults</button>
        </div>
      </div>

      <div style={{ fontWeight: 600 }}>Violations ({violations.length})</div>
      {violations.length === 0 ? <Empty label="No budget violations." /> : (
        <div style={{ display: "grid", gap: 4 }}>
          {violations.map((v, i) => (
            <div key={i} style={{ ...card, borderLeft: `3px solid ${v.severity === "error" ? "#ef4444" : "#f59e0b"}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10 }}>
                <span style={{ fontWeight: 600 }}>{v.scope} · {trunc(v.subject, 40)}</span>
                <span style={{ opacity: 0.7 }}>{v.metric}</span>
              </div>
              <div style={{ fontSize: 10, opacity: 0.85, marginTop: 2 }}>{v.message}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SuggestionsTab() {
  const suggestions = useMemo(() => computeSuggestions(), []);
  if (suggestions.length === 0) return <Empty label="No optimization suggestions right now. Nice." />;
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {suggestions.map((s) => (
        <div key={s.id} style={{ ...card, borderLeft: `3px solid ${s.priority === "high" ? "#ef4444" : s.priority === "medium" ? "#f59e0b" : "#94a3b8"}` }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 600 }}>{s.title}</span>
            <span style={{ opacity: 0.7, fontSize: 10, textTransform: "uppercase" }}>{s.priority}</span>
          </div>
          <div style={{ fontSize: 10, opacity: 0.6, marginTop: 2 }}>{trunc(s.subject, 60)}</div>
          <div style={{ fontSize: 10, opacity: 0.85, marginTop: 4 }}>{s.detail}</div>
        </div>
      ))}
    </div>
  );
}

function CompareTab() {
  const set = useMemo(() => getCompareSet(), []);
  const regs = useMemo(() => detectRegressions(), []);
  const routeRegs = useMemo(() => detectRouteRegressions(), []);
  const cols = [
    { label: "Current", s: set.current },
    { label: "Previous", s: set.previous },
    { label: "Best", s: set.best },
    { label: "Average", s: set.average },
  ];
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <table style={table}>
        <thead>
          <tr>
            <th style={th}>Metric</th>
            {cols.map((c) => <th key={c.label} style={thNum}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {(["totalQueries", "networkRequests", "totalBytes", "estimatedDbCost", "cacheHitRate", "duplicateOwners", "avgDurationMs", "violations"] as const).map((k) => (
            <tr key={k}>
              <td style={td}>{k}</td>
              {cols.map((c) => (
                <td key={c.label} style={tdNum}>{c.s ? fmtMetric(k, c.s[k] as number) : "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ fontWeight: 600, marginTop: 6 }}>Regressions</div>
      {regs.length === 0 ? <Empty label="Not enough history — snapshot a few sessions first." /> : (
        <div style={{ display: "grid", gap: 3 }}>
          {regs.map((r, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", ...card }}>
              <span>{r.metric}</span>
              <span style={{ color: r.direction === "regressed" ? "#f87171" : r.direction === "improved" ? "#4ade80" : "#94a3b8" }}>
                {r.direction === "regressed" ? "🔴" : r.direction === "improved" ? "🟢" : "🟡"} {r.deltaPct.toFixed(1)}%
              </span>
            </div>
          ))}
        </div>
      )}

      {routeRegs.length > 0 && (
        <>
          <div style={{ fontWeight: 600 }}>Route Score Changes</div>
          <div style={{ display: "grid", gap: 3 }}>
            {routeRegs.slice(0, 10).map((r, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", ...card }}>
                <span>{r.route}</span>
                <span style={{ color: r.direction === "regressed" ? "#f87171" : r.direction === "improved" ? "#4ade80" : "#94a3b8" }}>
                  {r.currentScore} ← {r.baselineScore.toFixed(0)} (Δ {r.delta.toFixed(0)})
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      <div>
        <button style={btn} onClick={() => { clearHistory(); location.reload(); }}>Clear history</button>
      </div>
    </div>
  );
}

function TrendsTab() {
  const points = useMemo(() => getTrendPoints(), []);
  if (points.length < 2) return <Empty label="Need at least 2 snapshots. Use Snap in the header." />;
  const series: Array<[string, number[], (v: number) => string]> = [
    ["Queries", points.map((p) => p.queries), (v) => v.toFixed(0)],
    ["Payload KB", points.map((p) => p.payloadKB), (v) => v.toFixed(1)],
    ["DB Cost", points.map((p) => p.dbCost), (v) => v.toLocaleString()],
    ["Cache Hit %", points.map((p) => p.cacheHitRate * 100), (v) => `${v.toFixed(0)}%`],
    ["Duplicate Owners", points.map((p) => p.duplicateOwners), (v) => v.toFixed(0)],
    ["Slow ms", points.map((p) => p.slowMs), (v) => v.toFixed(0)],
    ["Avg Route Score", points.map((p) => p.avgRouteScore), (v) => v.toFixed(0)],
  ];
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {series.map(([label, values, fmt]) => (
        <div key={label} style={card}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 600 }}>{label}</span>
            <span style={{ opacity: 0.7 }}>{fmt(values[values.length - 1])}</span>
          </div>
          <Sparkline values={values} />
        </div>
      ))}
    </div>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = max - min || 1;
  const w = 300, h = 32;
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - ((v - min) / range) * h).toFixed(1)}`).join(" ");
  return (
    <svg width={w} height={h} style={{ marginTop: 4 }}>
      <polyline points={pts} fill="none" stroke="#60a5fa" strokeWidth={1.5} />
    </svg>
  );
}

function LifecycleTab() {
  const [key, setKey] = useState<string>("");
  const keys = useMemo(() => Array.from(new Set(aggregateByKey().map((a) => a.key))).slice(0, 200), []);
  const entries = useMemo(() => computeLifecycle(key || undefined).slice(-80), [key]);
  const colors: Record<string, string> = {
    requested: "#60a5fa", "cache-lookup": "#22c55e", network: "#3b82f6",
    success: "#22c55e", error: "#ef4444", invalidated: "#f59e0b", refetched: "#a855f7",
  };
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <select value={key} onChange={(e) => setKey(e.target.value)} style={input}>
        <option value="">All keys</option>
        {keys.map((k) => <option key={k} value={k}>{trunc(k, 60)}</option>)}
      </select>
      {entries.length === 0 ? <Empty label="No lifecycle events." /> : (
        <div style={{ display: "grid", gap: 2 }}>
          {entries.map((e, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "80px 100px 1fr 80px", gap: 6, fontSize: 10, alignItems: "center" }}>
              <span style={{ opacity: 0.55 }}>{new Date(e.at).toLocaleTimeString()}</span>
              <span style={{ color: colors[e.event] ?? "#e2e8f0", fontWeight: 600 }}>{e.event}</span>
              <span title={e.key}>{trunc(e.key, 50)}</span>
              <span style={{ opacity: 0.6, textAlign: "right" }}>{e.detail ?? ""}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FingerprintsTab() {
  const rows = useMemo(() => aggregateByKey().sort((a, b) => b.dbCost - a.dbCost).slice(0, 60), []);
  return (
    <table style={table}>
      <thead><tr><th style={th}>Key</th><th style={th}>Fingerprint</th><th style={thNum}>Cost</th></tr></thead>
      <tbody>
        {rows.map((r) => {
          const arr = safeParse(r.key);
          const fp = fingerprintKey(arr);
          return (
            <tr key={r.key}>
              <td style={td} title={r.key}>{trunc(r.key, 32)}</td>
              <td style={td}><code>{formatFingerprint(fp)}</code></td>
              <td style={tdNum}>{r.dbCost.toLocaleString()}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/* ============================== Database (Supabase) ============================== */

function DatabaseTab() {
  const [view, setView] = useState<"summary" | "targets" | "routes" | "leaderboards" | "n+1" | "columns" | "suggestions" | "calls">("summary");
  const overview = useMemo(() => computeSupabaseOverview(), [view]);
  const calls = getSupabaseCalls();

  if (!calls.length) {
    return <Empty label="No Supabase requests recorded yet. Navigate the app to populate this tab." />;
  }

  const views: Array<typeof view> = ["summary", "targets", "routes", "leaderboards", "n+1", "columns", "suggestions", "calls"];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
        {views.map((v) => (
          <button key={v} style={{ ...tabBtn, ...(view === v ? tabBtnActive : {}) }} onClick={() => setView(v)}>{v}</button>
        ))}
        <button style={btn} onClick={() => { resetSupabaseCalls(); }}>Clear DB</button>
      </div>

      {view === "summary" && (
        <>
          <div style={grid2}>
            <Metric label="calls" value={overview.totalCalls.toLocaleString()} />
            <Metric label="reads / writes" value={`${overview.reads} / ${overview.writes}`} />
            <Metric label="rpcs" value={overview.rpcs.toLocaleString()} />
            <Metric label="R/W ratio" value={overview.readWriteRatio.toFixed(1)} />
            <Metric label="bytes" value={fmtBytes(overview.bytes)} />
            <Metric label="rows" value={overview.rows.toLocaleString()} />
            <Metric label="avg duration" value={`${overview.avgDurationMs.toFixed(0)}ms`} />
            <Metric label="est. cost" value={overview.estimatedCost.toLocaleString()} />
          </div>
          <div style={{ opacity: 0.65, fontSize: 10, marginTop: 4 }}>Top features by cost</div>
          <table style={table}>
            <thead><tr><th style={th}>feature</th><th style={thNum}>calls</th><th style={thNum}>bytes</th><th style={thNum}>cost</th></tr></thead>
            <tbody>
              {summarizeByFeature().slice(0, 8).map((f) => (
                <tr key={f.feature}>
                  <td style={td}>{f.feature}</td>
                  <td style={tdNum}>{f.calls}</td>
                  <td style={tdNum}>{fmtBytes(f.bytes)}</td>
                  <td style={tdNum}>{f.cost.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {view === "targets" && (
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>target</th><th style={th}>kind</th>
              <th style={thNum}>calls</th><th style={thNum}>R</th><th style={thNum}>W</th>
              <th style={thNum}>avg ms</th><th style={thNum}>bytes</th><th style={thNum}>rows</th>
              <th style={thNum}>cost</th><th style={thNum}>*</th><th style={th}>cols</th>
            </tr>
          </thead>
          <tbody>
            {summarizeByTarget().slice(0, 30).map((t) => (
              <tr key={`${t.kind}:${t.target}`}>
                <td style={td} title={t.target}>{trunc(t.target, 24)}</td>
                <td style={td}>{t.kind}</td>
                <td style={tdNum}>{t.calls}</td>
                <td style={tdNum}>{t.reads}</td>
                <td style={tdNum}>{t.writes}</td>
                <td style={tdNum}>{t.avgDurationMs.toFixed(0)}</td>
                <td style={tdNum}>{fmtBytes(t.bytes)}</td>
                <td style={tdNum}>{t.rows}</td>
                <td style={tdNum}>{t.costScore.toLocaleString()}</td>
                <td style={tdNum}>{t.wildcardCalls || ""}</td>
                <td style={td} title={Array.from(t.columnsRequested).join(", ")}>{t.columnsRequested.size}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {view === "routes" && (
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>route</th>
              <th style={thNum}>reads</th><th style={thNum}>writes</th>
              <th style={thNum}>bytes</th><th style={thNum}>cost</th><th style={th}>band</th>
              <th style={th}>top targets</th>
            </tr>
          </thead>
          <tbody>
            {summarizeByRoute().slice(0, 30).map((r) => (
              <tr key={r.route}>
                <td style={td} title={r.route}>{trunc(r.route, 28)}</td>
                <td style={tdNum}>{r.reads}</td>
                <td style={tdNum}>{r.writes}</td>
                <td style={tdNum}>{fmtBytes(r.bytes)}</td>
                <td style={tdNum}>{r.costScore.toLocaleString()}</td>
                <td style={td}><span style={bandBadge(r.band)}>{r.band}</span></td>
                <td style={td}>{r.topTargets.map((t) => `${t.target}(${t.calls})`).join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {view === "leaderboards" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <LeaderboardTable title="Slowest" rows={slowest()} valueFn={(c) => `${c.durationMs.toFixed(0)}ms`} />
          <LeaderboardTable title="Largest payloads" rows={largest()} valueFn={(c) => fmtBytes(c.bytes)} />
          <LeaderboardTable title="Highest cost" rows={costliest()} valueFn={(c) => c.costScore.toLocaleString()} />
          <div style={{ opacity: 0.65, fontSize: 10 }}>Most frequent queries</div>
          <table style={table}>
            <thead><tr><th style={th}>op</th><th style={th}>target</th><th style={th}>fingerprint</th><th style={thNum}>count</th></tr></thead>
            <tbody>
              {mostFrequent().map((f) => (
                <tr key={f.fingerprint}>
                  <td style={td}>{f.operation}</td>
                  <td style={td}>{f.target}</td>
                  <td style={td} title={f.fingerprint}>{trunc(f.fingerprint, 60)}</td>
                  <td style={tdNum}>{f.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {view === "n+1" && (() => {
        const findings = detectNPlusOne();
        if (!findings.length) return <Empty label="No N+1 patterns detected." />;
        return (
          <table style={table}>
            <thead>
              <tr><th style={th}>route</th><th style={th}>op</th><th style={th}>target</th><th style={thNum}>count</th><th style={thNum}>window</th><th style={thNum}>distinct</th><th style={thNum}>bytes</th></tr>
            </thead>
            <tbody>
              {findings.map((n) => (
                <tr key={`${n.route}:${n.fingerprint}`}>
                  <td style={td} title={n.route}>{trunc(n.route, 22)}</td>
                  <td style={td}>{n.operation}</td>
                  <td style={td}>{n.target}</td>
                  <td style={tdNum}>{n.count}</td>
                  <td style={tdNum}>{n.windowMs}ms</td>
                  <td style={tdNum}>{n.distinctFilterValues}</td>
                  <td style={tdNum}>{fmtBytes(n.totalBytes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        );
      })()}

      {view === "columns" && (
        <table style={table}>
          <thead>
            <tr><th style={th}>table</th><th style={thNum}>calls</th><th style={thNum}>*</th><th style={th}>columns requested</th></tr>
          </thead>
          <tbody>
            {columnUsage().slice(0, 30).map((c) => (
              <tr key={c.target}>
                <td style={td}>{c.target}</td>
                <td style={tdNum}>{c.totalCalls}</td>
                <td style={tdNum}>{c.wildcardCalls || ""}</td>
                <td style={td} title={c.requested.join(", ")}>
                  {c.requested.length ? trunc(c.requested.join(", "), 70) : <span style={{ opacity: 0.5 }}>—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {view === "suggestions" && (() => {
        const s = computeSupabaseSuggestions();
        const dupes = detectDuplicateOwners();
        if (!s.length && !dupes.length) return <Empty label="No suggestions — DB usage looks clean." />;
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {s.map((x) => (
              <div key={x.id} style={{ ...card, borderLeft: `3px solid ${x.severity === "error" ? "#ef4444" : x.severity === "warn" ? "#f59e0b" : "#60a5fa"}` }}>
                <div style={{ fontSize: 11 }}>{x.message}</div>
                {x.fingerprint && <div style={{ opacity: 0.55, fontSize: 10, marginTop: 2 }}><code>{trunc(x.fingerprint, 90)}</code></div>}
              </div>
            ))}
          </div>
        );
      })()}

      {view === "calls" && (
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>op</th><th style={th}>target</th><th style={thNum}>ms</th>
              <th style={thNum}>bytes</th><th style={thNum}>rows</th>
              <th style={th}>band</th><th style={th}>route</th><th style={th}>owner</th>
            </tr>
          </thead>
          <tbody>
            {calls.slice(-40).reverse().map((c) => (
              <tr key={c.id}>
                <td style={td}>{c.operation}</td>
                <td style={td} title={c.fingerprint}>{trunc(c.target, 20)}{c.single ? "·1" : ""}{c.wildcard ? "·*" : ""}</td>
                <td style={tdNum}>{c.durationMs.toFixed(0)}</td>
                <td style={tdNum}>{fmtBytes(c.bytes)}</td>
                <td style={tdNum}>{c.rows ?? ""}</td>
                <td style={td}><span style={bandBadge(c.costBand)}>{c.costBand}</span></td>
                <td style={td} title={c.route}>{trunc(c.route, 18)}</td>
                <td style={td} title={c.ownerHint}>{trunc(c.ownerHint ?? "—", 22)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function LeaderboardTable({ title, rows, valueFn }: { title: string; rows: Array<import("./supabase-fingerprint").SupabaseCall>; valueFn: (c: import("./supabase-fingerprint").SupabaseCall) => string }) {
  if (!rows.length) return null;
  return (
    <div>
      <div style={{ opacity: 0.65, fontSize: 10, marginBottom: 2 }}>{title}</div>
      <table style={table}>
        <thead><tr><th style={th}>op</th><th style={th}>target</th><th style={th}>route</th><th style={thNum}>value</th></tr></thead>
        <tbody>
          {rows.slice(0, 6).map((c) => (
            <tr key={c.id}>
              <td style={td}>{c.operation}</td>
              <td style={td}>{trunc(c.target, 22)}</td>
              <td style={td}>{trunc(c.route, 22)}</td>
              <td style={tdNum}>{valueFn(c)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function bandBadge(band: string): React.CSSProperties {
  const color =
    band === "very-low" ? "#22c55e" :
    band === "low" ? "#84cc16" :
    band === "medium" ? "#f59e0b" :
    band === "high" ? "#f97316" : "#ef4444";
  return { background: `${color}22`, color, padding: "1px 6px", borderRadius: 99, fontSize: 10, fontWeight: 600 };
}

/* ---------- primitives ---------- */


function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div style={card}>
      <div style={{ opacity: 0.65, fontSize: 10 }}>{label}</div>
      <div style={{ fontSize: 16, fontWeight: 600, marginTop: 2 }}>{value}</div>
    </div>
  );
}
function Empty({ label }: { label: string }) {
  return <div style={{ opacity: 0.6, fontSize: 11, padding: 12 }}>{label}</div>;
}
function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}
function trunc(s: string, n: number): string { return s.length > n ? s.slice(0, n - 1) + "…" : s; }
function safeParse(s: string): unknown[] {
  try { const p = JSON.parse(s); return Array.isArray(p) ? p : [p]; } catch { return [s]; }
}
function fmtMetric(k: string, v: number): string {
  if (v == null || Number.isNaN(v)) return "—";
  if (k === "totalBytes") return fmtBytes(v);
  if (k === "cacheHitRate") return `${(v * 100).toFixed(0)}%`;
  if (k === "avgDurationMs") return `${v.toFixed(0)}ms`;
  if (k === "estimatedDbCost" || k === "totalQueries" || k === "networkRequests") return v.toLocaleString();
  return v.toFixed(1);
}
function scoreBadge(score: number): React.CSSProperties {
  const color = score >= 90 ? "#22c55e" : score >= 75 ? "#84cc16" : score >= 60 ? "#f59e0b" : score >= 40 ? "#f97316" : "#ef4444";
  return { background: `${color}22`, color, padding: "2px 8px", borderRadius: 99, fontWeight: 600, fontSize: 11 };
}

/* ---------- styles ---------- */

const panelBase: React.CSSProperties = {
  position: "fixed", bottom: 12, right: 12, zIndex: 999999,
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 11,
  background: "rgba(15,23,42,0.94)", color: "#e2e8f0",
  border: "1px solid rgba(148,163,184,0.3)", borderRadius: 10,
  boxShadow: "0 10px 30px rgba(0,0,0,0.35)", backdropFilter: "blur(8px)",
};
const header: React.CSSProperties = {
  padding: "8px 12px", display: "flex", justifyContent: "space-between", alignItems: "center",
  borderBottom: "1px solid rgba(148,163,184,0.2)", gap: 8,
};
const tabs: React.CSSProperties = {
  display: "flex", flexWrap: "wrap", gap: 2, padding: "6px 8px",
  borderBottom: "1px solid rgba(148,163,184,0.15)",
};
const tabBtn: React.CSSProperties = {
  padding: "3px 8px", fontSize: 10, background: "transparent", color: "#cbd5e1",
  border: "1px solid transparent", borderRadius: 4, cursor: "pointer",
  fontFamily: "inherit", textTransform: "capitalize",
};
const tabBtnActive: React.CSSProperties = {
  background: "rgba(96,165,250,0.15)", border: "1px solid rgba(96,165,250,0.4)", color: "#f8fafc",
};
const body: React.CSSProperties = { padding: 10, overflow: "auto", flex: 1 };
const btn: React.CSSProperties = {
  padding: "3px 8px", fontSize: 10, background: "rgba(148,163,184,0.15)",
  color: "#e2e8f0", border: "1px solid rgba(148,163,184,0.35)",
  borderRadius: 4, cursor: "pointer", fontFamily: "inherit",
};
const input: React.CSSProperties = {
  padding: "3px 6px", fontSize: 10, background: "rgba(15,23,42,0.6)",
  color: "#e2e8f0", border: "1px solid rgba(148,163,184,0.3)",
  borderRadius: 4, fontFamily: "inherit",
};
const grid2: React.CSSProperties = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 };
const card: React.CSSProperties = {
  background: "rgba(148,163,184,0.08)", border: "1px solid rgba(148,163,184,0.15)",
  borderRadius: 6, padding: "6px 8px",
};
const table: React.CSSProperties = { width: "100%", borderCollapse: "collapse", fontSize: 10 };
const th: React.CSSProperties = {
  textAlign: "left", padding: "4px 6px", borderBottom: "1px solid rgba(148,163,184,0.2)",
  opacity: 0.7, fontWeight: 500,
};
const thNum: React.CSSProperties = { ...th, textAlign: "right" };
const td: React.CSSProperties = {
  padding: "3px 6px", borderBottom: "1px solid rgba(148,163,184,0.08)", whiteSpace: "nowrap",
};
const tdNum: React.CSSProperties = { ...td, textAlign: "right", fontVariantNumeric: "tabular-nums" };
