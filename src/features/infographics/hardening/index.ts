/**
 * Infographics Studio — Phase 7: Production hardening runners.
 *
 * This module does NOT add features. It codifies the audits Phase 7
 * describes so they can be run in dev tooling, CI, or debug overlays and
 * return a machine-readable report. The prose report lives in
 * `docs/infographics-production-readiness.md`.
 */

export type Severity = "critical" | "high" | "medium" | "low" | "info";

export interface Finding {
  id: string;
  area:
    | "architecture" | "bundle" | "rendering" | "canvas" | "mobile"
    | "a11y" | "errors" | "ai" | "ux" | "motion" | "memory"
    | "export" | "autosave" | "analytics" | "security"
    | "testing" | "docs" | "extension";
  severity: Severity;
  message: string;
  hint?: string;
  owner?: string;
}

export interface AuditProbe {
  id: string;
  run: () => Finding[] | Promise<Finding[]>;
}

export interface ReadinessReport {
  ranAt: number;
  findings: Finding[];
  bySeverity: Record<Severity, number>;
  byArea: Record<string, number>;
  passed: boolean;
}

const SEVERITY_ORDER: Severity[] = ["critical", "high", "medium", "low", "info"];

export function summarize(findings: Finding[]): ReadinessReport {
  const bySeverity: Record<Severity, number> = {
    critical: 0, high: 0, medium: 0, low: 0, info: 0,
  };
  const byArea: Record<string, number> = {};
  for (const f of findings) {
    bySeverity[f.severity] += 1;
    byArea[f.area] = (byArea[f.area] ?? 0) + 1;
  }
  return {
    ranAt: Date.now(),
    findings: [...findings].sort(
      (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity),
    ),
    bySeverity,
    byArea,
    passed: bySeverity.critical === 0 && bySeverity.high === 0,
  };
}

export async function runReadiness(probes: AuditProbe[]): Promise<ReadinessReport> {
  const all: Finding[] = [];
  for (const p of probes) {
    try {
      const out = await p.run();
      all.push(...out);
    } catch (err) {
      all.push({
        id: `probe-${p.id}-crashed`,
        area: "architecture",
        severity: "high",
        message: `Probe ${p.id} threw`,
        hint: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }
  return summarize(all);
}

/**
 * Static checklist — turns the Phase 7 "Final Checklist" into probe
 * inputs that CI or a dev overlay can toggle to green as each is proven.
 */
export const FINAL_CHECKLIST: readonly { id: string; label: string; area: Finding["area"] }[] = [
  { id: "no-ts-errors", label: "No TypeScript errors", area: "architecture" },
  { id: "no-eslint", label: "No ESLint warnings in the feature", area: "architecture" },
  { id: "no-react-warnings", label: "No React warnings", area: "rendering" },
  { id: "no-hydration", label: "No hydration issues", area: "rendering" },
  { id: "no-console-errors", label: "No console errors", area: "rendering" },
  { id: "no-a11y-regressions", label: "No accessibility regressions", area: "a11y" },
  { id: "no-layout-overflow", label: "No layout overflow", area: "ux" },
  { id: "no-dead-ui", label: "No dead UI", area: "ux" },
  { id: "keyboard-nav", label: "Keyboard navigation intact", area: "a11y" },
  { id: "no-dupe-logic", label: "No duplicated logic", area: "architecture" },
  { id: "no-extra-deps", label: "No unnecessary dependencies", area: "bundle" },
  { id: "mobile-parity", label: "Mobile parity achieved", area: "mobile" },
  { id: "print-verified", label: "Print verified", area: "export" },
  { id: "export-verified", label: "Export verified", area: "export" },
  { id: "autosave-verified", label: "Autosave verified", area: "autosave" },
  { id: "lighthouse", label: "Lighthouse targets met", area: "bundle" },
  { id: "perf-budget", label: "Performance budget respected", area: "canvas" },
] as const;
