import type { CheckResult, Finding, ReadinessCategory, Severity, Status } from "./types";

export const nowMs = () => Date.now();
export const newId = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

export function clamp(v: number, lo = 0, hi = 1) {
  return Math.min(hi, Math.max(lo, v));
}

export const finding = (
  id: string,
  severity: Severity,
  message: string,
  remediation?: string,
): Finding => ({ id, severity, message, remediation });

export function summarize(findings: Finding[]): { status: Status; score: number } {
  const critical = findings.filter((f) => f.severity === "critical").length;
  const high = findings.filter((f) => f.severity === "high").length;
  const medium = findings.filter((f) => f.severity === "medium").length;
  const low = findings.filter((f) => f.severity === "low").length;
  const penalty = 1 - clamp(1 * critical + 0.4 * high + 0.15 * medium + 0.05 * low);
  const score = clamp(penalty);
  const status: Status = critical > 0 ? "fail" : high > 0 ? "warn" : score < 0.7 ? "warn" : "pass";
  return { status, score };
}

export function buildResult(input: {
  id: string;
  name: string;
  category: ReadinessCategory;
  findings: Finding[];
  gates?: string[];
  startedAt: number;
  scoreOverride?: number;
  metadata?: Record<string, unknown>;
}): CheckResult {
  const { status, score } = summarize(input.findings);
  return {
    id: input.id,
    name: input.name,
    category: input.category,
    status: input.scoreOverride !== undefined ? (input.scoreOverride >= 0.9 ? "pass" : input.scoreOverride >= 0.7 ? "warn" : "fail") : status,
    score: input.scoreOverride ?? score,
    durationMs: nowMs() - input.startedAt,
    findings: input.findings,
    gates: input.gates,
    metadata: input.metadata,
  };
}

export function skipped(id: string, name: string, category: ReadinessCategory): CheckResult {
  return {
    id,
    name,
    category,
    status: "skipped",
    score: 1,
    durationMs: 0,
    findings: [{ id: `${id}.skipped`, severity: "info", message: `${name} skipped (no probe wired)` }],
  };
}
