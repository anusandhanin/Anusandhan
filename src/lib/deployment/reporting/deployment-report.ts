import type { DeploymentReport, ValidationReport } from "../types";

export function scoreValidation(v: ValidationReport | null | undefined): number {
  if (!v || !v.checks.length) return 0;
  const pass = v.checks.filter((c) => c.status === "pass").length;
  const warn = v.checks.filter((c) => c.status === "warn").length;
  return (pass + warn * 0.5) / v.checks.length;
}

export function overallScore(report: DeploymentReport): number {
  const parts = [
    ...report.validations.map(scoreValidation),
    scoreValidation(report.smoke),
    scoreValidation(report.postDeploy),
  ];
  const filtered = parts.filter((p) => p > 0);
  if (!filtered.length) return 0;
  const base = filtered.reduce((a, b) => a + b, 0) / filtered.length;
  const canaryPenalty = report.canary.some((c) => c.aborted) ? 0.2 : 0;
  const rollbackPenalty = report.rolledBack ? 0.5 : 0;
  return Math.max(0, Math.min(1, base - canaryPenalty - rollbackPenalty));
}

export function renderReportMarkdown(r: DeploymentReport): string {
  return [
    `# Deployment ${r.context.deploymentId}`,
    `- Version: ${r.context.version} (${r.context.commitSha})`,
    `- Environment: ${r.context.environment}`,
    `- Actor: ${r.context.actor}`,
    `- Duration: ${r.durationMs}ms`,
    `- Stage: ${r.stage}`,
    `- Rolled back: ${r.rolledBack}${r.rollbackReason ? ` (${r.rollbackReason})` : ""}`,
    `- Overall score: ${(r.score * 100).toFixed(1)}%`,
    ``,
    `## Validations`,
    ...r.validations.map((v) => `- ${v.category}: ${v.status} (${v.checks.length} checks)`),
    ``,
    `## Smoke: ${r.smoke?.status ?? "n/a"}`,
    `## Canary`,
    ...r.canary.map((c) => `- ${c.step.percent}%: err=${c.metrics.errorRate}, p95=${c.metrics.latencyP95Ms}ms, aborted=${c.aborted}`),
    ``,
    `## Feature Flags`,
    ...r.featureFlags.map((f) => `- ${f.key}: enabled=${f.enabled}${f.rollout?.percent != null ? `, ${f.rollout.percent}%` : ""}`),
  ].join("\n");
}
