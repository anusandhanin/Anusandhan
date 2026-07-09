import type { Check, CheckContext } from "../types";
import { buildResult, finding, nowMs, skipped } from "../util";

export const eventReplayCheck: Check = {
  id: "check.events",
  name: "Event Replay Validation",
  category: "events",
  gates: ["gate.event.replay"],
  async run(ctx: CheckContext) {
    if (!ctx.probes.events) return skipped(this.id, this.name, this.category);
    const startedAt = nowMs();
    const e = await ctx.probes.events();
    const findings = [];
    const detRatio = e.totalEvents ? e.deterministic / e.totalEvents : 0;
    if (detRatio < 0.98)
      findings.push(finding("events.determinism", "high", `Determinism ${(detRatio * 100).toFixed(1)}%`));
    if (!e.duplicatesHandled) findings.push(finding("events.dup", "high", "Duplicate events not handled"));
    if (!e.orderingCorrect) findings.push(finding("events.order", "high", "Ordering incorrect"));
    if (!e.recoveryOk) findings.push(finding("events.recovery", "high", "Recovery failed"));
    if (!e.idempotencyOk) findings.push(finding("events.idempotency", "critical", "Event idempotency broken"));
    return buildResult({ id: this.id, name: this.name, category: this.category, findings, gates: this.gates, startedAt });
  },
};
