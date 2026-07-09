import type { Check, CheckContext } from "../types";
import { buildResult, clamp, finding, nowMs, skipped } from "../util";

export const costCheck: Check = {
  id: "check.cost",
  name: "Cost Validation",
  category: "cost",
  gates: ["gate.cost"],
  async run(ctx: CheckContext) {
    if (!ctx.probes.cost) return skipped(this.id, this.name, this.category);
    const startedAt = nowMs();
    const c = await ctx.probes.cost();
    const findings = [];
    const budget = c.budgetUsd || ctx.config.budgetUsd || Infinity;
    for (const [scale, usd] of Object.entries(c.monthlyProjectionUsd)) {
      if (usd > budget)
        findings.push(finding(`cost.${scale}`, "high", `Projection at ${scale}: $${usd.toFixed(2)} > budget $${budget}`));
    }
    const overshoot = Math.max(
      0,
      ...Object.values(c.monthlyProjectionUsd).map((v) => (v - budget) / (budget || 1)),
    );
    return buildResult({
      id: this.id,
      name: this.name,
      category: this.category,
      findings,
      gates: this.gates,
      startedAt,
      scoreOverride: clamp(1 - overshoot),
    });
  },
};
