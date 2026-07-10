import { queryAudit } from "./audit";
import { getMetricsSnapshot } from "@/integrations/monitoring/metrics";

/**
 * Serialization helpers for admin exports (P21.8).
 *
 * Always returns plain strings so callers can send them directly through
 * server functions or download endpoints. Sensitive fields (tokens,
 * signed URLs, secret values) never enter these exports because their
 * source data doesn't contain them.
 */

export type ExportFormat = "json" | "csv";

export interface ExportBundle {
  filename: string;
  contentType: string;
  body: string;
}

function toCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return "";
  const headers = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const escape = (v: unknown) => {
    const s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const lines = [headers.join(",")];
  for (const row of rows) lines.push(headers.map((h) => escape(row[h])).join(","));
  return lines.join("\n");
}

export function exportAuditLog(format: ExportFormat = "json"): ExportBundle {
  const { events } = queryAudit({ limit: 500 });
  if (format === "csv") {
    return {
      filename: `audit-${Date.now()}.csv`,
      contentType: "text/csv",
      body: toCsv(events as unknown as Array<Record<string, unknown>>),
    };
  }
  return {
    filename: `audit-${Date.now()}.json`,
    contentType: "application/json",
    body: JSON.stringify({ generatedAt: new Date().toISOString(), events }, null, 2),
  };
}

export function exportObservability(): ExportBundle {
  const snap = getMetricsSnapshot();
  return {
    filename: `observability-${Date.now()}.json`,
    contentType: "application/json",
    body: JSON.stringify(snap, null, 2),
  };
}

export function exportJson(name: string, payload: unknown): ExportBundle {
  return {
    filename: `${name}-${Date.now()}.json`,
    contentType: "application/json",
    body: JSON.stringify(payload, null, 2),
  };
}

export function exportCsv(name: string, rows: Array<Record<string, unknown>>): ExportBundle {
  return {
    filename: `${name}-${Date.now()}.csv`,
    contentType: "text/csv",
    body: toCsv(rows),
  };
}
