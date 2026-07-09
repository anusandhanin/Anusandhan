import type { Check, CheckContext } from "../types";
import { buildResult, finding, nowMs, skipped } from "../util";

export const providerCheck: Check = {
  id: "check.providers",
  name: "Provider Failover Validation",
  category: "providers",
  critical: true,
  gates: ["gate.provider.failover"],
  async run(ctx: CheckContext) {
    if (!ctx.probes.providers) return skipped(this.id, this.name, this.category);
    const startedAt = nowMs();
    const p = await ctx.probes.providers();
    const findings = [];
    if (p.providers.length < 2)
      findings.push(finding("providers.count", "high", "Fewer than 2 providers configured — no failover possible"));
    for (const prov of p.providers) {
      if (!prov.failoverOk)
        findings.push(finding(`providers.${prov.name}.failover`, "critical", `Failover from ${prov.name} failed`));
      if (!prov.supportsStreaming)
        findings.push(finding(`providers.${prov.name}.stream`, "low", `${prov.name} lacks streaming`));
      if (!prov.supportsStructuredOutput)
        findings.push(finding(`providers.${prov.name}.json`, "medium", `${prov.name} lacks structured output`));
    }
    if (!p.chaosDrillPassed)
      findings.push(finding("providers.chaos", "high", "Provider chaos drill did not pass"));
    return buildResult({ id: this.id, name: this.name, category: this.category, findings, gates: this.gates, startedAt });
  },
};
