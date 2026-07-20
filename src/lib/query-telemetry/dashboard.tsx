/**
 * Query Telemetry V2 — floating dev dashboard.
 *
 * Entire module is DEV-only; the parent import in `src/routes/__root.tsx`
 * is behind `import.meta.env.DEV` so Vite drops the whole bundle in prod.
 *
 * Tabs: Overview · Queries · Ownership · Waterfall · Invalidations ·
 * Payload · Routes · Heatmap.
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

type Tab =
  | "overview"
  | "queries"
  | "ownership"
  | "waterfall"
  | "invalidations"
  | "payload"
  | "routes"
  | "heatmap";

export function TelemetryDashboard() {
  const [, setTick] = useState(0);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");

  useEffect(() => {
    const unsub = subscribe(() => setTick((n) => n + 1));
    const t = setInterval(() => setTick((n) => n + 1), 2000);
    return () => {
      unsub();
      clearInterval(t);
    };
  }, []);

  const overview = useMemo(() => computeOverview(), [tab, open]);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        style={{
          ...panelBase,
          padding: "6px 12px",
          cursor: "pointer",
          display: "flex",
          gap: 10,
          alignItems: "center",
        }}
        aria-label="Open Query Telemetry"
      >
        <span style={{ fontWeight: 600 }}>QT · {overview.networkRequests}n</span>
        <span style={{ opacity: 0.7 }}>{(overview.cacheHitRate * 100).toFixed(0)}% hit</span>
        <span style={{ opacity: 0.55 }}>{fmtBytes(overview.totalBytes)}</span>
      </button>
    );
  }

  return (
    <div
      style={{
        ...panelBase,
        width: 560,
        maxHeight: "70vh",
        display: "flex",
        flexDirection: "column",
        padding: 0,
        overflow: "hidden",
      }}
    >
      <div style={header}>
        <strong>Query Telemetry</strong>
        <div style={{ display: "flex", gap: 6 }}>
          <button style={btn} onClick={() => exportJSON()}>JSON</button>
          <button style={btn} onClick={() => exportCSV()}>CSV</button>
          <button style={btn} onClick={() => exportMarkdown()}>MD</button>
          <button style={btn} onClick={() => { resetTelemetry(); setTick((n) => n + 1); }}>Clear</button>
          <button style={btn} onClick={() => setOpen(false)}>×</button>
        </div>
      </div>

      <div style={tabs}>
        {(["overview", "queries", "ownership", "waterfall", "invalidations", "payload", "routes", "heatmap"] as Tab[]).map(
          (t) => (
            <button
              key={t}
              style={{ ...tabBtn, ...(tab === t ? tabBtnActive : {}) }}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ),
        )}
      </div>

      <div style={body}>
        {tab === "overview" && <OverviewTab />}
        {tab === "queries" && <QueriesTab />}
        {tab === "ownership" && <OwnershipTab />}
        {tab === "waterfall" && <WaterfallTab />}
        {tab === "invalidations" && <InvalidationsTab />}
        {tab === "payload" && <PayloadTab />}
        {tab === "routes" && <RoutesTab />}
        {tab === "heatmap" && <HeatmapTab />}
      </div>
    </div>
  );
}

function OverviewTab() {
  const o = computeOverview();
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
    </div>
  );
}

function QueriesTab() {
  const rows = useMemo(
    () => aggregateByKey().sort((a, b) => b.dbCost - a.dbCost).slice(0, 60),
    [],
  );
  return (
    <table style={table}>
      <thead>
        <tr>
          <th style={th}>Key</th>
          <th style={th}>Hook</th>
          <th style={thNum}>Rows</th>
          <th style={thNum}>KB</th>
          <th style={thNum}>ms</th>
          <th style={thNum}>Hits</th>
          <th style={thNum}>Retries</th>
          <th style={thNum}>Cost</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <td style={td} title={r.key}>{trunc(r.key, 34)}</td>
            <td style={td}>{Array.from(r.hooks).join(", ") || "—"}</td>
            <td style={tdNum}>{r.totalRows}</td>
            <td style={tdNum}>{(r.avgBytes / 1024).toFixed(1)}</td>
            <td style={tdNum}>{r.avgDurationMs.toFixed(0)}</td>
            <td style={tdNum}>{r.cacheHits}</td>
            <td style={tdNum}>{r.retries}</td>
            <td style={tdNum}>{r.dbCost.toLocaleString()}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function OwnershipTab() {
  const rows = useMemo(
    () =>
      aggregateByKey()
        .filter((a) => a.owners.size > 1 || a.hooks.size > 1)
        .sort((a, b) => b.owners.size - a.owners.size),
    [],
  );
  if (rows.length === 0) return <Empty label="No duplicated owners. Every query has a single owning component." />;
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {rows.map((r) => (
        <div key={r.key} style={card}>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>{r.key}</div>
          <div style={{ opacity: 0.75, fontSize: 10 }}>
            <b>{r.owners.size} owners</b> — should be shared via a hook
          </div>
          <div style={{ marginTop: 4 }}>
            Components: {Array.from(r.owners).join(", ") || "—"}
          </div>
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
              <div
                style={{
                  position: "absolute",
                  left: `${offset}%`,
                  width: `${width}%`,
                  height: "100%",
                  background: e.fromCache ? "#22c55e" : e.status === "error" ? "#ef4444" : "#60a5fa",
                  borderRadius: 3,
                }}
                title={`${e.durationMs.toFixed(0)}ms · ${e.owner}`}
              />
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
            {new Date(i.at).toLocaleTimeString()} · source: {i.source}
            {i.mutation ? ` · mutation: ${i.mutation}` : ""}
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
      <thead>
        <tr>
          <th style={th}>Key</th>
          <th style={thNum}>Rows</th>
          <th style={thNum}>Avg KB</th>
          <th style={thNum}>Total KB</th>
        </tr>
      </thead>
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
      <thead>
        <tr>
          <th style={th}>Route</th>
          <th style={thNum}>Queries</th>
          <th style={thNum}>Payload</th>
          <th style={thNum}>DB Cost</th>
          <th style={thNum}>Blocking ms</th>
        </tr>
      </thead>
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
          {arr.length === 0 ? (
            <div style={{ opacity: 0.5, fontSize: 10 }}>—</div>
          ) : (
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

function trunc(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

/* ---------- styles ---------- */

const panelBase: React.CSSProperties = {
  position: "fixed",
  bottom: 12,
  right: 12,
  zIndex: 999999,
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
  fontSize: 11,
  background: "rgba(15,23,42,0.94)",
  color: "#e2e8f0",
  border: "1px solid rgba(148,163,184,0.3)",
  borderRadius: 10,
  boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
  backdropFilter: "blur(8px)",
};

const header: React.CSSProperties = {
  padding: "8px 12px",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  borderBottom: "1px solid rgba(148,163,184,0.2)",
};

const tabs: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: 2,
  padding: "6px 8px",
  borderBottom: "1px solid rgba(148,163,184,0.15)",
};

const tabBtn: React.CSSProperties = {
  padding: "3px 8px",
  fontSize: 10,
  background: "transparent",
  color: "#cbd5e1",
  border: "1px solid transparent",
  borderRadius: 4,
  cursor: "pointer",
  fontFamily: "inherit",
  textTransform: "capitalize",
};

const tabBtnActive: React.CSSProperties = {
  background: "rgba(96,165,250,0.15)",
  border: "1px solid rgba(96,165,250,0.4)",
  color: "#f8fafc",
};

const body: React.CSSProperties = {
  padding: 10,
  overflow: "auto",
  flex: 1,
};

const btn: React.CSSProperties = {
  padding: "3px 8px",
  fontSize: 10,
  background: "rgba(148,163,184,0.15)",
  color: "#e2e8f0",
  border: "1px solid rgba(148,163,184,0.35)",
  borderRadius: 4,
  cursor: "pointer",
  fontFamily: "inherit",
};

const grid2: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 6,
};

const card: React.CSSProperties = {
  background: "rgba(148,163,184,0.08)",
  border: "1px solid rgba(148,163,184,0.15)",
  borderRadius: 6,
  padding: "6px 8px",
};

const table: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  fontSize: 10,
};

const th: React.CSSProperties = {
  textAlign: "left",
  padding: "4px 6px",
  borderBottom: "1px solid rgba(148,163,184,0.2)",
  opacity: 0.7,
  fontWeight: 500,
};

const thNum: React.CSSProperties = { ...th, textAlign: "right" };

const td: React.CSSProperties = {
  padding: "3px 6px",
  borderBottom: "1px solid rgba(148,163,184,0.08)",
  whiteSpace: "nowrap",
};

const tdNum: React.CSSProperties = { ...td, textAlign: "right", fontVariantNumeric: "tabular-nums" };
