/**
 * Query Telemetry V3 — HTML performance report export.
 */
import { detectAllViolations, getBudgets } from "./budgets";
import { getCompareSet } from "./history";
import { aggregateByKey, computeOverview } from "./metrics";
import { detectRegressions, detectRouteRegressions } from "./regression";
import { computeRouteScores } from "./scoring";
import { topOpportunities } from "./suggestions";

function download(name: string, body: string, mime: string) {
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function esc(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

export function exportHTMLReport(): void {
  const o = computeOverview();
  const scores = computeRouteScores();
  const violations = detectAllViolations();
  const suggestions = topOpportunities(10);
  const regressions = detectRegressions();
  const routeRegressions = detectRouteRegressions();
  const compare = getCompareSet();
  const budgets = getBudgets();
  const top = aggregateByKey().sort((a, b) => b.dbCost - a.dbCost).slice(0, 20);

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Query Telemetry Report</title>
<style>
body{font:14px/1.5 -apple-system,Segoe UI,sans-serif;color:#0f172a;background:#f8fafc;margin:0;padding:32px}
h1,h2{margin:0 0 12px}h2{margin-top:32px;border-bottom:1px solid #cbd5e1;padding-bottom:6px}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px}
.card{background:white;border:1px solid #e2e8f0;border-radius:8px;padding:12px}
.card .l{font-size:11px;color:#64748b}.card .v{font-size:20px;font-weight:600;margin-top:4px}
table{width:100%;border-collapse:collapse;background:white;border-radius:8px;overflow:hidden;font-size:12px}
th,td{padding:6px 10px;text-align:left;border-bottom:1px solid #f1f5f9}
th{background:#f1f5f9;font-weight:600}.n{text-align:right;font-variant-numeric:tabular-nums}
.badge{display:inline-block;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:600}
.warn{background:#fef3c7;color:#92400e}.err{background:#fee2e2;color:#991b1b}
.good{background:#dcfce7;color:#166534}.neut{background:#e2e8f0;color:#475569}
.reg{background:#fee2e2;color:#991b1b}.imp{background:#dcfce7;color:#166534}
small{color:#64748b}
</style></head><body>
<h1>Query Telemetry V3 Report</h1>
<small>Generated ${new Date().toLocaleString()}</small>

<h2>Overview</h2>
<div class="grid">
  <div class="card"><div class="l">Total events</div><div class="v">${o.totalQueries}</div></div>
  <div class="card"><div class="l">Network requests</div><div class="v">${o.networkRequests}</div></div>
  <div class="card"><div class="l">Cache hit rate</div><div class="v">${(o.cacheHitRate * 100).toFixed(0)}%</div></div>
  <div class="card"><div class="l">Avg duration</div><div class="v">${o.avgDurationMs.toFixed(0)}ms</div></div>
  <div class="card"><div class="l">Avg payload</div><div class="v">${(o.avgBytes / 1024).toFixed(1)} KB</div></div>
  <div class="card"><div class="l">DB cost</div><div class="v">${o.estimatedDbCost.toLocaleString()}</div></div>
  <div class="card"><div class="l">Duplicate owners</div><div class="v">${o.duplicateOwners}</div></div>
  <div class="card"><div class="l">Violations</div><div class="v">${violations.length}</div></div>
</div>

<h2>Route Scores</h2>
<table><thead><tr><th>Route</th><th class="n">Score</th><th>Grade</th><th class="n">Queries</th><th class="n">Payload</th><th class="n">Cache hit</th><th>Slowest key</th></tr></thead><tbody>
${scores.map((s) => `<tr><td>${esc(s.route)}</td><td class="n">${s.score}</td><td><span class="badge ${s.score >= 75 ? "good" : s.score >= 60 ? "warn" : "err"}">${s.grade}</span></td><td class="n">${s.queries}</td><td class="n">${(s.payloadBytes / 1024).toFixed(1)} KB</td><td class="n">${(s.cacheHitRate * 100).toFixed(0)}%</td><td>${esc(s.slowestKey ?? "—")}</td></tr>`).join("")}
</tbody></table>

<h2>Budget Violations (${violations.length})</h2>
<table><thead><tr><th>Severity</th><th>Scope</th><th>Subject</th><th>Metric</th><th class="n">Actual</th><th class="n">Budget</th><th>Message</th></tr></thead><tbody>
${violations.map((v) => `<tr><td><span class="badge ${v.severity === "error" ? "err" : "warn"}">${v.severity}</span></td><td>${v.scope}</td><td>${esc(v.subject)}</td><td>${v.metric}</td><td class="n">${v.actual}</td><td class="n">${v.budget}</td><td>${esc(v.message)}</td></tr>`).join("")}
</tbody></table>

<h2>Top Optimization Opportunities</h2>
<table><thead><tr><th>Priority</th><th>Title</th><th>Subject</th><th>Detail</th></tr></thead><tbody>
${suggestions.map((s) => `<tr><td><span class="badge ${s.priority === "high" ? "err" : "warn"}">${s.priority}</span></td><td>${esc(s.title)}</td><td>${esc(s.subject)}</td><td>${esc(s.detail)}</td></tr>`).join("")}
</tbody></table>

<h2>Regression vs Baseline</h2>
<table><thead><tr><th>Metric</th><th class="n">Current</th><th class="n">Baseline</th><th class="n">Δ %</th><th>Direction</th></tr></thead><tbody>
${regressions.map((r) => `<tr><td>${esc(r.metric)}</td><td class="n">${r.current.toFixed(2)}</td><td class="n">${r.baseline.toFixed(2)}</td><td class="n">${r.deltaPct.toFixed(1)}%</td><td><span class="badge ${r.direction === "regressed" ? "reg" : r.direction === "improved" ? "imp" : "neut"}">${r.direction}</span></td></tr>`).join("")}
</tbody></table>

<h2>Route Regressions</h2>
<table><thead><tr><th>Route</th><th class="n">Current</th><th class="n">Baseline</th><th class="n">Δ</th><th>Direction</th></tr></thead><tbody>
${routeRegressions.map((r) => `<tr><td>${esc(r.route)}</td><td class="n">${r.currentScore}</td><td class="n">${r.baselineScore.toFixed(0)}</td><td class="n">${r.delta.toFixed(0)}</td><td><span class="badge ${r.direction === "regressed" ? "reg" : r.direction === "improved" ? "imp" : "neut"}">${r.direction}</span></td></tr>`).join("")}
</tbody></table>

<h2>Top 20 Queries by DB Cost</h2>
<table><thead><tr><th>Key</th><th>Feature</th><th class="n">Calls</th><th class="n">Avg ms</th><th class="n">Avg KB</th><th class="n">Rows</th><th class="n">DB Cost</th></tr></thead><tbody>
${top.map((a) => `<tr><td>${esc(a.key)}</td><td>${esc(a.feature)}</td><td class="n">${a.totalCalls}</td><td class="n">${a.avgDurationMs.toFixed(0)}</td><td class="n">${(a.avgBytes / 1024).toFixed(1)}</td><td class="n">${a.totalRows}</td><td class="n">${a.dbCost.toLocaleString()}</td></tr>`).join("")}
</tbody></table>

<h2>Budgets</h2>
<pre style="background:white;padding:12px;border-radius:8px;border:1px solid #e2e8f0;">${esc(JSON.stringify(budgets, null, 2))}</pre>

<h2>Session Comparison</h2>
<pre style="background:white;padding:12px;border-radius:8px;border:1px solid #e2e8f0;">${esc(JSON.stringify({ current: compare.current, previous: compare.previous, best: compare.best, average: compare.average }, null, 2))}</pre>
</body></html>`;

  download(`query-telemetry-report-${Date.now()}.html`, html, "text/html");
}

export function exportPerformanceSummary(): void {
  const o = computeOverview();
  const violations = detectAllViolations();
  const suggestions = topOpportunities(10);
  const scores = computeRouteScores();
  const regressions = detectRegressions();

  const lines: string[] = [];
  lines.push(`# Query Telemetry Performance Summary`);
  lines.push(`_${new Date().toISOString()}_\n`);
  lines.push(`## Snapshot`);
  lines.push(`- Events: ${o.totalQueries}, Network: ${o.networkRequests}, Cache hit: ${(o.cacheHitRate * 100).toFixed(0)}%`);
  lines.push(`- Payload: ${(o.totalBytes / 1024).toFixed(0)} KB, DB cost: ${o.estimatedDbCost.toLocaleString()}`);
  lines.push(`- Violations: ${violations.length}, Duplicate owners: ${o.duplicateOwners}\n`);

  lines.push(`## Route Health (worst first)`);
  scores.slice(0, 15).forEach((s) =>
    lines.push(`- ${s.route}: **${s.score}/100** (${s.grade}) — ${s.queries} queries, ${(s.payloadBytes / 1024).toFixed(0)} KB`),
  );

  lines.push(`\n## Top Opportunities`);
  suggestions.forEach((s) => lines.push(`- **[${s.priority}]** ${s.title} — ${s.subject}\n  ${s.detail}`));

  lines.push(`\n## Regressions vs Baseline`);
  regressions.forEach((r) => lines.push(`- ${r.metric}: ${r.deltaPct.toFixed(1)}% (${r.direction})`));

  download(`query-telemetry-summary-${Date.now()}.md`, lines.join("\n"), "text/markdown");
}
