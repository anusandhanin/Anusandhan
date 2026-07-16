/**
 * RC3 Release Governance — machine-checkable release checklist.
 * Consumers register signed-off items; `releaseReadiness` produces
 * a gating verdict. Additive over RC2's `release-audit`.
 */

export type GovernanceGate =
  | "feature-freeze" | "quality-audit" | "accessibility" | "performance"
  | "analytics" | "ai-quality" | "content-quality" | "documentation"
  | "regression" | "cross-browser" | "mobile" | "rollback"
  | "post-release-monitoring";

export interface GovernanceItem {
  gate: GovernanceGate;
  passed: boolean;
  owner?: string;
  note?: string;
  checkedAt: string;
}

const REQUIRED: GovernanceGate[] = [
  "feature-freeze", "quality-audit", "accessibility", "performance",
  "analytics", "ai-quality", "content-quality", "documentation",
  "regression", "rollback",
];

export interface GovernanceReport {
  ready: boolean;
  missing: GovernanceGate[];
  failed: GovernanceGate[];
  passedCount: number;
  totalRequired: number;
}

export function releaseReadiness(items: GovernanceItem[]): GovernanceReport {
  const byGate = new Map(items.map((i) => [i.gate, i]));
  const missing: GovernanceGate[] = [];
  const failed: GovernanceGate[] = [];
  let passed = 0;
  for (const gate of REQUIRED) {
    const item = byGate.get(gate);
    if (!item) { missing.push(gate); continue; }
    if (!item.passed) { failed.push(gate); continue; }
    passed += 1;
  }
  return {
    ready: missing.length === 0 && failed.length === 0,
    missing, failed, passedCount: passed, totalRequired: REQUIRED.length,
  };
}
