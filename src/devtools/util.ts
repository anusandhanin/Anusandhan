import type {
  CheckResult,
  CheckStatus,
  Finding,
  Severity,
  ValidationCategory,
  ValidationReport,
} from "./types";

export const now = () => Date.now();
export const iso = () => new Date().toISOString();

export function clamp(v: number, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, v));
}

export function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function finding(
  id: string,
  category: ValidationCategory,
  severity: Severity,
  message: string,
  extra: Partial<Finding> = {},
): Finding {
  return { id, category, severity, message, ...extra };
}

export function statusOf(findings: Finding[]): { status: CheckStatus; score: number } {
  const err = findings.filter((f) => f.severity === "error").length;
  const warn = findings.filter((f) => f.severity === "warn").length;
  const penalty = clamp(1 - (err * 0.35 + warn * 0.1));
  const status: CheckStatus = err > 0 ? "fail" : warn > 0 ? "warn" : "pass";
  return { status, score: penalty };
}

export function buildResult(input: {
  id: string;
  name: string;
  category: ValidationCategory;
  findings: Finding[];
  startedAt: number;
  metadata?: Record<string, unknown>;
}): CheckResult {
  const { status, score } = statusOf(input.findings);
  return {
    id: input.id,
    name: input.name,
    category: input.category,
    status,
    score,
    durationMs: now() - input.startedAt,
    findings: input.findings,
    metadata: input.metadata,
  };
}

export function aggregateReport(results: CheckResult[], startedAt: number): ValidationReport {
  const findings = results.flatMap((r) => r.findings);
  const failCount = results.filter((r) => r.status === "fail").length;
  const warnCount = results.filter((r) => r.status === "warn").length;
  const passCount = results.filter((r) => r.status === "pass").length;
  const skippedCount = results.filter((r) => r.status === "skipped").length;
  const status: CheckStatus =
    failCount > 0 ? "fail" : warnCount > 0 ? "warn" : passCount === 0 ? "skipped" : "pass";
  const cats: Record<string, number[]> = {};
  for (const r of results) (cats[r.category] ??= []).push(r.score);
  const categoryScores = Object.fromEntries(
    Object.entries(cats).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]),
  ) as ValidationReport["categoryScores"];
  const overall = results.length
    ? results.reduce((a, r) => a + r.score, 0) / results.length
    : 1;
  const finishedAt = iso();
  return {
    id: newId("dpqt"),
    startedAt: new Date(startedAt).toISOString(),
    finishedAt,
    durationMs: now() - startedAt,
    overallScore: clamp(overall),
    status,
    results,
    findings,
    categoryScores,
    passCount,
    warnCount,
    failCount,
    skippedCount,
  };
}
