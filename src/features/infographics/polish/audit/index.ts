/**
 * Final production audit checklist. `runAudit()` returns a snapshot
 * dev-tools can render. Each check is deliberately narrow so failures
 * point at a single owner.
 */

export interface AuditItem {
  id: string;
  label: string;
  pass: boolean;
  note?: string;
}

export interface AuditReport {
  items: AuditItem[];
  passed: number;
  total: number;
  ok: boolean;
}

export interface AuditProbes {
  hasVisualGlitches: () => boolean;
  hasLayoutShift: () => boolean;
  hasOverflowingPanel: () => boolean;
  hasInconsistentSpacing: () => boolean;
  hasDeadButtons: () => boolean;
  hasInaccessibleControls: () => boolean;
  hasBlockingRender: () => boolean;
  hasConsoleErrors: () => boolean;
  hasUnnecessaryReRenders: () => boolean;
  mobileParity: () => boolean;
  printVerified: () => boolean;
}

const CHECK_LABELS: Record<keyof AuditProbes, string> = {
  hasVisualGlitches: "No visual glitches",
  hasLayoutShift: "No layout shift",
  hasOverflowingPanel: "No overflowing panels",
  hasInconsistentSpacing: "No inconsistent spacing",
  hasDeadButtons: "No dead buttons",
  hasInaccessibleControls: "No inaccessible controls",
  hasBlockingRender: "No blocking renders",
  hasConsoleErrors: "No console errors",
  hasUnnecessaryReRenders: "No unnecessary re-renders",
  mobileParity: "Mobile parity achieved",
  printVerified: "Print output verified",
};

const NEGATED: (keyof AuditProbes)[] = [
  "hasVisualGlitches",
  "hasLayoutShift",
  "hasOverflowingPanel",
  "hasInconsistentSpacing",
  "hasDeadButtons",
  "hasInaccessibleControls",
  "hasBlockingRender",
  "hasConsoleErrors",
  "hasUnnecessaryReRenders",
];

export function runAudit(probes: AuditProbes): AuditReport {
  const items: AuditItem[] = (Object.keys(CHECK_LABELS) as (keyof AuditProbes)[]).map((key) => {
    const raw = probes[key]();
    const pass = NEGATED.includes(key) ? raw === false : raw === true;
    return { id: key, label: CHECK_LABELS[key], pass };
  });
  const passed = items.filter((i) => i.pass).length;
  return { items, passed, total: items.length, ok: passed === items.length };
}
