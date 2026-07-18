/**
 * Dev-only floating query monitor panel.
 *
 * The entire module is imported only from a `import.meta.env.DEV` branch in
 * `src/routes/__root.tsx`, so it is dropped from production bundles by Vite.
 */
import { useEffect, useState } from "react";
import { exportReport, getSnapshot, printSessionSummary, subscribe } from "./query-monitor";

export function QueryMonitorPanel() {
  const [snap, setSnap] = useState(getSnapshot());
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const unsub = subscribe(() => setSnap(getSnapshot()));
    const t = setInterval(() => setSnap(getSnapshot()), 1000);
    return () => {
      unsub();
      clearInterval(t);
    };
  }, []);

  return (
    <div
      style={{
        position: "fixed",
        bottom: 12,
        right: 12,
        zIndex: 999999,
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 11,
        background: "rgba(15, 23, 42, 0.92)",
        color: "#e2e8f0",
        border: "1px solid rgba(148, 163, 184, 0.3)",
        borderRadius: 10,
        padding: open ? 12 : "6px 10px",
        maxWidth: 280,
        boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
        backdropFilter: "blur(8px)",
      }}
    >
      <div
        onClick={() => setOpen((v) => !v)}
        style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", gap: 12 }}
      >
        <span style={{ fontWeight: 600 }}>QM · {snap.activeQueries} active</span>
        <span style={{ opacity: 0.7 }}>{(snap.hitRate * 100).toFixed(0)}% hit</span>
      </div>
      {open && (
        <div style={{ marginTop: 8, display: "grid", gap: 4 }}>
          <Row label="Route" value={snap.currentRoute} />
          <Row label="Active" value={String(snap.activeQueries)} />
          <Row label="Network" value={String(snap.network)} />
          <Row label="Cache hits" value={String(snap.cacheHits)} />
          <Row label="Duplicates" value={String(snap.duplicates)} />
          <Row label="Refetches" value={String(snap.refetches)} />
          <Row label="Hit rate" value={`${(snap.hitRate * 100).toFixed(0)}%`} />
          <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
            <button style={btn} onClick={() => exportReport()}>Export</button>
            <button style={btn} onClick={() => printSessionSummary()}>Log</button>
          </div>
        </div>
      )}
    </div>
  );
}

const btn: React.CSSProperties = {
  flex: 1,
  padding: "4px 8px",
  fontSize: 11,
  background: "rgba(148,163,184,0.15)",
  color: "#e2e8f0",
  border: "1px solid rgba(148,163,184,0.35)",
  borderRadius: 6,
  cursor: "pointer",
  fontFamily: "inherit",
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
      <span style={{ opacity: 0.65 }}>{label}</span>
      <span style={{ maxWidth: 170, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{value}</span>
    </div>
  );
}
