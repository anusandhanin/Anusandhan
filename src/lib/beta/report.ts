import type { BetaReport, CheckResult } from "./types";

export type ExportFormat = "json" | "markdown" | "html" | "csv";

export function exportReport(report: BetaReport, format: ExportFormat): string {
  switch (format) {
    case "json":
      return JSON.stringify(report, null, 2);
    case "csv":
      return toCsv(report.results);
    case "html":
      return toHtml(report);
    case "markdown":
    default:
      return toMarkdown(report);
  }
}

function toCsv(results: CheckResult[]): string {
  const header = "id,name,category,status,score,findings";
  const rows = results.map(
    (r) => `${r.id},${r.name},${r.category},${r.status},${r.score.toFixed(3)},${r.findings.length}`,
  );
  return [header, ...rows].join("\n");
}

function toMarkdown(report: BetaReport): string {
  const lines: string[] = [];
  lines.push(`# Beta Readiness Report — ${report.status}`);
  lines.push(``);
  lines.push(`- **Overall score:** ${(report.overallScore * 100).toFixed(1)} / 100`);
  lines.push(`- **Environment:** ${report.env}`);
  lines.push(`- **Generated:** ${new Date(report.ranAt).toISOString()}`);
  if (report.reasons.length) {
    lines.push(`\n## Blockers`);
    for (const r of report.reasons) lines.push(`- ${r}`);
  }
  lines.push(`\n## Category scores`);
  for (const [cat, score] of Object.entries(report.categoryScores)) {
    lines.push(`- **${cat}**: ${(score * 100).toFixed(1)}`);
  }
  lines.push(`\n## Checks`);
  for (const r of report.results) {
    lines.push(`### ${r.name} — ${r.status.toUpperCase()} (${(r.score * 100).toFixed(1)})`);
    if (!r.findings.length) lines.push(`No findings.`);
    for (const f of r.findings) lines.push(`- [${f.severity}] ${f.message}`);
  }
  if (report.certificate) lines.push(`\n---\n\n${report.certificate}`);
  return lines.join("\n");
}

function toHtml(report: BetaReport): string {
  const rows = report.results
    .map(
      (r) =>
        `<tr><td>${r.name}</td><td>${r.category}</td><td>${r.status}</td><td>${(r.score * 100).toFixed(1)}</td><td>${r.findings.length}</td></tr>`,
    )
    .join("");
  return `<!doctype html><meta charset="utf-8"><title>Beta Readiness</title><h1>Beta Readiness — ${report.status}</h1><p>Overall: ${(report.overallScore * 100).toFixed(1)} / 100</p><table border="1" cellpadding="6"><thead><tr><th>Check</th><th>Category</th><th>Status</th><th>Score</th><th>Findings</th></tr></thead><tbody>${rows}</tbody></table>`;
}

export function certificate(report: BetaReport): string {
  if (report.status !== "PASS") return "";
  return `✅ Beta Readiness Certificate\nGenerated: ${new Date(report.ranAt).toISOString()}\nOverall: ${(report.overallScore * 100).toFixed(1)}/100\nEnvironment: ${report.env}\nAll launch gates satisfied.`;
}
