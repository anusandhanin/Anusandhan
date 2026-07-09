import type { Check, CheckContext } from "../types";
import { buildResult, clamp, finding, nowMs, skipped } from "../util";

export const evaluationCheck: Check = {
  id: "check.evaluation",
  name: "AI Evaluation Validation",
  category: "evaluation",
  critical: true,
  gates: ["gate.ai.evaluation"],
  async run(ctx: CheckContext) {
    if (!ctx.probes.evaluation) return skipped(this.id, this.name, this.category);
    const startedAt = nowMs();
    const e = await ctx.probes.evaluation();
    const findings = [];
    const passRate = e.totalCases ? e.passed / e.totalCases : 0;
    if (passRate < 0.85)
      findings.push(finding("eval.pass", "critical", `Evaluation pass rate ${(passRate * 100).toFixed(1)}%`));
    if (e.hallucinationRate > 0.15)
      findings.push(finding("eval.hallucination", "high", `Hallucination rate ${(e.hallucinationRate * 100).toFixed(1)}%`));
    if (e.consistency < 0.8)
      findings.push(finding("eval.consistency", "medium", `Consistency ${(e.consistency * 100).toFixed(1)}%`));
    if (e.regressions > 0)
      findings.push(finding("eval.regressions", "high", `${e.regressions} regressions detected`));
    for (const [cat, score] of Object.entries(e.categoryScores)) {
      if (score < 0.7)
        findings.push(finding(`eval.category.${cat}`, "medium", `${cat} score ${(score * 100).toFixed(1)}%`));
    }
    const score = clamp(passRate * 0.6 + e.consistency * 0.25 + (1 - e.hallucinationRate) * 0.15);
    return buildResult({ id: this.id, name: this.name, category: this.category, findings, gates: this.gates, startedAt, scoreOverride: score });
  },
};
