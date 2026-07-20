/**
 * Export helpers — download telemetry as CSV, JSON, or Markdown.
 * DEV-only usage.
 */
import { aggregateByKey, computeOverview, computeRouteSummaries } from "./metrics";
import { getInvalidations, getRecords } from "./storage";

function download(name: string, body: string, mime: string) {
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportJSON() {
  const payload = {
    generatedAt: new Date().toISOString(),
    overview: computeOverview(),
    routes: computeRouteSummaries(),
    invalidations: getInvalidations(),
    aggregates: aggregateByKey().map((a) => ({
      ...a,
      owners: Array.from(a.owners),
      hooks: Array.from(a.hooks),
      routes: Array.from(a.routes),
    })),
    records: getRecords(),
  };
  download(`query-telemetry-${Date.now()}.json`, JSON.stringify(payload, null, 2), "application/json");
}

export function exportCSV() {
  const rows = aggregateByKey();
  const header = [
    "key",
    "feature",
    "totalCalls",
    "network",
    "cacheHits",
    "avgDurationMs",
    "maxDurationMs",
    "avgBytes",
    "totalRows",
    "dbCost",
    "owners",
    "hooks",
    "routes",
    "refetches",
    "invalidations",
    "errors",
  ];
  const lines = [header.join(",")];
  for (const r of rows) {
    const cells = [
      csv(r.key),
      csv(r.feature),
      r.totalCalls,
      r.network,
      r.cacheHits,
      r.avgDurationMs.toFixed(1),
      r.maxDurationMs.toFixed(1),
      r.avgBytes.toFixed(0),
      r.totalRows,
      r.dbCost,
      csv(Array.from(r.owners).join("|")),
      csv(Array.from(r.hooks).join("|")),
      csv(Array.from(r.routes).join("|")),
      r.refetches,
      r.invalidations,
      r.errors,
    ];
    lines.push(cells.join(","));
  }
  download(`query-telemetry-${Date.now()}.csv`, lines.join("\n"), "text/csv");
}

export function exportMarkdown() {
  const o = computeOverview();
  const rows = aggregateByKey().sort((a, b) => b.dbCost - a.dbCost);
  const out: string[] = [];
  out.push(`# Query Telemetry Report`);
  out.push(`_Generated ${new Date().toISOString()}_\n`);
  out.push(`## Overview`);
  out.push(`- Total events: **${o.totalQueries}**`);
  out.push(`- Network requests: **${o.networkRequests}**`);
  out.push(`- Cache hit rate: **${(o.cacheHitRate * 100).toFixed(0)}%**`);
  out.push(`- Avg duration: **${o.avgDurationMs.toFixed(0)}ms**`);
  out.push(`- Avg payload: **${(o.avgBytes / 1024).toFixed(2)} KB**`);
  out.push(`- Estimated DB cost: **${o.estimatedDbCost.toLocaleString()}**`);
  out.push(`- Duplicate-owner queries: **${o.duplicateOwners}**\n`);
  out.push(`## Top queries by cost\n`);
  out.push(`| Key | Owners | Calls | Avg ms | KB | Rows | DB Cost |`);
  out.push(`|---|---|---|---|---|---|---|`);
  for (const r of rows.slice(0, 25)) {
    out.push(
      `| \`${r.key}\` | ${Array.from(r.owners).join(", ") || "—"} | ${r.totalCalls} | ${r.avgDurationMs.toFixed(0)} | ${(r.avgBytes / 1024).toFixed(1)} | ${r.totalRows} | ${r.dbCost.toLocaleString()} |`,
    );
  }
  download(`query-telemetry-${Date.now()}.md`, out.join("\n"), "text/markdown");
}

function csv(v: string): string {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}
