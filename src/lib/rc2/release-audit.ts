/**
 * RC2 Release Audit — module scorecard producing a release-ready
 * report. Deliberately declarative: modules register a set of
 * predicates and get a normalized score + risk list.
 */

export type AuditCategory =
  | "architecture" | "accessibility" | "performance" | "ux"
  | "analytics" | "focus" | "session" | "context" | "workspaceMemory"
  | "loading" | "emptyStates" | "completion" | "keyboard"
  | "designTokens" | "documentation" | "tests" | "typeSafety";

export interface AuditCheck {
  category: AuditCategory;
  weight: number;               // 0..1
  passed: boolean;
  note?: string;
}

export interface ModuleAudit {
  moduleId: string;
  checks: AuditCheck[];
}

export interface AuditResult {
  moduleId: string;
  score: number;                // 0..1
  byCategory: Partial<Record<AuditCategory, number>>;
  risks: string[];
}

export function scoreModule(audit: ModuleAudit): AuditResult {
  const byCategory: Partial<Record<AuditCategory, { got: number; max: number }>> = {};
  let got = 0, max = 0;
  for (const c of audit.checks) {
    const bucket = byCategory[c.category] ?? { got: 0, max: 0 };
    bucket.max += c.weight;
    if (c.passed) bucket.got += c.weight;
    byCategory[c.category] = bucket;
    max += c.weight;
    if (c.passed) got += c.weight;
  }
  const risks = audit.checks
    .filter((c) => !c.passed)
    .map((c) => `${c.category}: ${c.note ?? "check failed"}`);
  return {
    moduleId: audit.moduleId,
    score: max ? got / max : 0,
    byCategory: Object.fromEntries(
      Object.entries(byCategory).map(([k, v]) => [k, v.max ? v.got / v.max : 0]),
    ) as Partial<Record<AuditCategory, number>>,
    risks,
  };
}

export interface ReleaseReport {
  generatedAt: string;
  overallScore: number;
  modules: AuditResult[];
  topRisks: string[];
}

export function generateReleaseReport(audits: ModuleAudit[]): ReleaseReport {
  const results = audits.map(scoreModule);
  const overall = results.length
    ? results.reduce((a, r) => a + r.score, 0) / results.length
    : 0;
  const topRisks = results
    .flatMap((r) => r.risks.map((risk) => `${r.moduleId} — ${risk}`))
    .slice(0, 15);
  return {
    generatedAt: new Date().toISOString(),
    overallScore: overall,
    modules: results,
    topRisks,
  };
}
