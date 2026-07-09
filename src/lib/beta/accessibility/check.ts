import type { Check, CheckContext } from "../types";
import { buildResult, clamp, finding, nowMs, skipped } from "../util";

export const accessibilityCheck: Check = {
  id: "check.accessibility",
  name: "Accessibility Review",
  category: "accessibility",
  gates: ["gate.accessibility"],
  async run(ctx: CheckContext) {
    if (!ctx.probes.accessibility) return skipped(this.id, this.name, this.category);
    const startedAt = nowMs();
    const a = await ctx.probes.accessibility();
    const findings = [];
    if (a.wcagLevel === "none")
      findings.push(finding("a11y.wcag", "high", "WCAG compliance not established"));
    if (!a.keyboardNav) findings.push(finding("a11y.keyboard", "high", "Keyboard navigation broken"));
    if (!a.focusOrder) findings.push(finding("a11y.focus", "medium", "Focus order incorrect"));
    if (!a.contrastOk) findings.push(finding("a11y.contrast", "medium", "Contrast failures"));
    if (!a.ariaLabels) findings.push(finding("a11y.aria", "medium", "Missing ARIA labels"));
    if (!a.screenReader) findings.push(finding("a11y.sr", "medium", "Screen reader support missing"));
    if (!a.responsive) findings.push(finding("a11y.responsive", "medium", "Non-responsive layout"));
    if (!a.touchTargets) findings.push(finding("a11y.touch", "low", "Touch targets under 44px"));
    if (a.contrastFailures > 0)
      findings.push(finding("a11y.contrast.count", "medium", `${a.contrastFailures} contrast failures`));
    if (a.ariaIssues > 0)
      findings.push(finding("a11y.aria.count", "medium", `${a.ariaIssues} ARIA issues`));
    const score = clamp(
      (a.keyboardNav ? 0.25 : 0) +
        (a.focusOrder ? 0.15 : 0) +
        (a.contrastOk ? 0.15 : 0) +
        (a.ariaLabels ? 0.15 : 0) +
        (a.screenReader ? 0.15 : 0) +
        (a.responsive ? 0.1 : 0) +
        (a.touchTargets ? 0.05 : 0),
    );
    return buildResult({ id: this.id, name: this.name, category: this.category, findings, gates: this.gates, startedAt, scoreOverride: score });
  },
};
