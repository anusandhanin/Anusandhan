import type { Check, CheckContext } from "../types";
import { buildResult, clamp, finding, nowMs, skipped } from "../util";

export const workflowReplayCheck: Check = {
  id: "check.workflow",
  name: "Workflow Replay Validation",
  category: "workflow",
  gates: ["gate.workflow.replay"],
  async run(ctx: CheckContext) {
    if (!ctx.probes.workflows) return skipped(this.id, this.name, this.category);
    const startedAt = nowMs();
    const w = await ctx.probes.workflows();
    const findings = [];
    const consistency = w.totalWorkflows ? w.outputsConsistent / w.totalWorkflows : 0;
    if (consistency < 0.95)
      findings.push(finding("wf.consistency", "high", `Output consistency ${(consistency * 100).toFixed(1)}%`));
    if (w.regressions > 0)
      findings.push(finding("wf.regressions", "critical", `${w.regressions} workflow regressions`));
    if (w.avgLatencyMs > 4000)
      findings.push(finding("wf.latency", "medium", `Avg workflow latency ${w.avgLatencyMs}ms`));
    return buildResult({
      id: this.id,
      name: this.name,
      category: this.category,
      findings,
      gates: this.gates,
      startedAt,
      scoreOverride: clamp(consistency - (w.regressions > 0 ? 0.3 : 0)),
    });
  },
};
