import type { Check, CheckContext } from "../types";
import { buildResult, clamp, finding, nowMs, skipped } from "../util";

export const knowledgeGraphCheck: Check = {
  id: "check.knowledge-graph",
  name: "Knowledge Graph Validation",
  category: "knowledge-graph",
  critical: true,
  gates: ["gate.knowledge-graph"],
  async run(ctx: CheckContext) {
    if (!ctx.probes.knowledgeGraph) return skipped(this.id, this.name, this.category);
    const startedAt = nowMs();
    const k = await ctx.probes.knowledgeGraph();
    const findings = [];
    if (k.entityIntegrity < 0.95)
      findings.push(finding("kg.integrity", "high", `Entity integrity ${(k.entityIntegrity * 100).toFixed(1)}%`));
    if (k.brokenReferences > 0)
      findings.push(finding("kg.refs", "critical", `${k.brokenReferences} broken references`));
    if (k.cycles > 0)
      findings.push(finding("kg.cycles", "high", `${k.cycles} cycles detected`));
    if (k.duplicates > 5)
      findings.push(finding("kg.duplicates", "medium", `${k.duplicates} duplicates`));
    if (k.embeddingCoverage < 0.8)
      findings.push(finding("kg.embeddings", "medium", `Embedding coverage ${(k.embeddingCoverage * 100).toFixed(1)}%`));
    if (k.searchAccuracy < 0.75)
      findings.push(finding("kg.search", "high", `Search accuracy ${(k.searchAccuracy * 100).toFixed(1)}%`));
    if (!k.vectorIndexHealthy)
      findings.push(finding("kg.vector", "high", "Vector index unhealthy"));
    const score = clamp(
      0.35 * k.entityIntegrity + 0.25 * k.searchAccuracy + 0.2 * k.embeddingCoverage +
      (k.vectorIndexHealthy ? 0.1 : 0) + (k.brokenReferences === 0 ? 0.1 : 0),
    );
    return buildResult({ id: this.id, name: this.name, category: this.category, findings, gates: this.gates, startedAt, scoreOverride: score });
  },
};
