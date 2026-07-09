import type { ValidationReport } from "./types";

export function reportToJson(r: ValidationReport): string {
  return JSON.stringify(r, null, 2);
}

export function reportToMarkdown(r: ValidationReport): string {
  const lines: string[] = [];
  lines.push(`# Validation Report ${r.id}`);
  lines.push(`- Target: \`${r.target}\` (${r.level})`);
  lines.push(`- Status: **${r.status}**`);
  lines.push(`- Entities: ${r.entitiesChecked} · Passed: ${r.passedChecks} · Failed: ${r.failedChecks} · Warnings: ${r.warnings}`);
  lines.push(`- Duration: ${r.durationMs}ms`);
  lines.push(`\n## Scores`);
  for (const [k, v] of Object.entries(r.scores)) lines.push(`- ${k}: ${(v * 100).toFixed(1)}%`);
  if (r.recommendations.length) {
    lines.push(`\n## Recommendations`);
    for (const rec of r.recommendations) lines.push(`- ${rec}`);
  }
  if (r.issues.length) {
    lines.push(`\n## Issues (${r.issues.length})`);
    for (const i of r.issues.slice(0, 200)) {
      lines.push(`- [${i.severity}] \`${i.ruleId}\` ${i.entityId ? `(${i.entityId}) ` : ""}${i.message}`);
    }
  }
  return lines.join("\n");
}

export function reportToCsv(r: ValidationReport): string {
  const header = "id,ruleId,category,severity,entityId,message";
  const rows = r.issues.map((i) =>
    [i.id, i.ruleId, i.category, i.severity, i.entityId ?? "", JSON.stringify(i.message)].join(","),
  );
  return [header, ...rows].join("\n");
}
