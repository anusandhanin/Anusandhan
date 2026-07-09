import type { Check, CheckContext, CheckResult } from "../types";
import { buildResult, clamp, finding, nowMs, skipped } from "../util";

export const performanceCheck: Check = {
  id: "check.performance",
  name: "Performance Validation",
  category: "performance",
  gates: ["gate.performance.sla"],
  async run(ctx: CheckContext): Promise<CheckResult> {
    if (!ctx.probes.performance) return skipped(this.id, this.name, this.category);
    const startedAt = nowMs();
    const p = await ctx.probes.performance();
    const findings = [];
    const sla = ctx.config.slaP95Ms ?? 3000;
    if (p.apiP95Ms > sla) findings.push(finding("perf.api", "high", `API p95 ${p.apiP95Ms}ms > ${sla}ms`));
    if (p.workflowP95Ms > sla * 2) findings.push(finding("perf.workflow", "high", `Workflow p95 ${p.workflowP95Ms}ms too slow`));
    if (p.aiP95Ms > 8000) findings.push(finding("perf.ai", "medium", `AI p95 ${p.aiP95Ms}ms`));
    if (p.dbP95Ms > 500) findings.push(finding("perf.db", "medium", `DB p95 ${p.dbP95Ms}ms`));
    if (p.cacheHitRate < 0.4) findings.push(finding("perf.cache", "medium", `Cache hit rate ${(p.cacheHitRate * 100).toFixed(1)}%`));
    if (p.coldStartMs > 3000) findings.push(finding("perf.cold", "low", `Cold start ${p.coldStartMs}ms`));
    if (p.streamingTokensPerSec < 20) findings.push(finding("perf.stream", "low", `Streaming ${p.streamingTokensPerSec} tok/s`));
    const score = clamp(
      1 -
        Math.max(0, p.apiP95Ms - sla) / (sla * 4) -
        Math.max(0, p.dbP95Ms - 500) / 2000 -
        Math.max(0, 0.4 - p.cacheHitRate),
    );
    return buildResult({ id: this.id, name: this.name, category: this.category, findings, gates: this.gates, startedAt, scoreOverride: score });
  },
};

export const loadCheck: Check = {
  id: "check.load",
  name: "Load Testing",
  category: "load",
  gates: ["gate.performance.sla"],
  async run(ctx: CheckContext): Promise<CheckResult> {
    if (!ctx.probes.load) return skipped(this.id, this.name, this.category);
    const startedAt = nowMs();
    const l = await ctx.probes.load();
    const sla = l.slaP95Ms || ctx.config.slaP95Ms || 3000;
    const maxErr = l.slaMaxErrorRate ?? ctx.config.slaMaxErrorRate ?? 0.02;
    const findings = [];
    for (const t of l.tiers) {
      if (t.p95Ms > sla) findings.push(finding(`load.${t.users}.p95`, "high", `${t.users} users: p95 ${t.p95Ms}ms > ${sla}ms`));
      if (t.errorRate > maxErr) findings.push(finding(`load.${t.users}.err`, "high", `${t.users} users: error rate ${(t.errorRate * 100).toFixed(2)}%`));
      if (t.cpuPct > 85) findings.push(finding(`load.${t.users}.cpu`, "medium", `${t.users} users: CPU ${t.cpuPct}%`));
    }
    return buildResult({ id: this.id, name: this.name, category: this.category, findings, gates: this.gates, startedAt });
  },
};
