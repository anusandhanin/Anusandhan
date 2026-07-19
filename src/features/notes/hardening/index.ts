/**
 * Notes Studio hardening — mirrors the Phase-7 pattern established for
 * Infographics. `runReadiness()` collects findings from probes; the
 * final checklist doubles as a CI gate.
 */

export type Severity = "critical" | "high" | "medium" | "low" | "info";

export interface Finding {
  id: string;
  area:
    | "architecture" | "editor" | "ai" | "knowledge" | "integration"
    | "modes" | "revision" | "collections" | "search" | "history"
    | "offline" | "export" | "analytics" | "raman" | "a11y" | "perf";
  severity: Severity;
  message: string;
  hint?: string;
}

export interface AuditProbe {
  id: string;
  run: () => Finding[] | Promise<Finding[]>;
}

export interface ReadinessReport {
  ranAt: number;
  findings: Finding[];
  bySeverity: Record<Severity, number>;
  passed: boolean;
}

const ORDER: Severity[] = ["critical", "high", "medium", "low", "info"];

export async function runReadiness(probes: AuditProbe[]): Promise<ReadinessReport> {
  const all: Finding[] = [];
  for (const p of probes) {
    try { all.push(...(await p.run())); }
    catch (err) {
      all.push({
        id: `probe-${p.id}-crashed`, area: "architecture", severity: "high",
        message: `Probe ${p.id} threw`,
        hint: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }
  const bySeverity: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const f of all) bySeverity[f.severity] += 1;
  return {
    ranAt: Date.now(),
    findings: [...all].sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity)),
    bySeverity,
    passed: bySeverity.critical === 0 && bySeverity.high === 0,
  };
}

export const FINAL_CHECKLIST: readonly { id: string; label: string }[] = [
  { id: "no-ts-errors",        label: "No TypeScript errors" },
  { id: "no-eslint",           label: "No ESLint warnings in the feature" },
  { id: "no-react-warnings",   label: "No React warnings" },
  { id: "no-hydration",        label: "No hydration issues" },
  { id: "no-console-errors",   label: "No console errors" },
  { id: "a11y-pass",           label: "Accessibility audit passes" },
  { id: "keyboard-only",       label: "Keyboard-only workflow verified" },
  { id: "mobile-parity",       label: "Mobile parity achieved" },
  { id: "print-verified",      label: "Print output verified" },
  { id: "export-verified",     label: "All export formats verified" },
  { id: "autosave-verified",   label: "Autosave + conflict resolution verified" },
  { id: "offline-verified",    label: "Offline editing verified" },
  { id: "search-verified",     label: "Semantic search verified" },
  { id: "raman-grounded",      label: "Raman prompts grounded in current note" },
  { id: "integration-links",   label: "Integration links open target surfaces with note context" },
  { id: "perf-budget",         label: "Performance budget respected" },
] as const;
