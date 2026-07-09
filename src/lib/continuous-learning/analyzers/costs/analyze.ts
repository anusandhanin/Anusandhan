import type { AnalysisResult, CostSample } from "../../shared/types";
import { draftToRecommendation, newId, nowMs } from "../../shared/util";

export interface CostFindings {
  totalSpend: number;
  spendByProvider: Record<string, number>;
  spendByWorkflow: Record<string, number>;
  topSpenders: Array<{ id: string; usd: number }>;
}

export function analyzeCosts(samples: CostSample[]): AnalysisResult<CostFindings> {
  const spendByProvider: Record<string, number> = {};
  const spendByWorkflow: Record<string, number> = {};
  let total = 0;
  for (const s of samples) {
    total += s.usd;
    if (s.provider) spendByProvider[s.provider] = (spendByProvider[s.provider] ?? 0) + s.usd;
    if (s.workflowId) spendByWorkflow[s.workflowId] = (spendByWorkflow[s.workflowId] ?? 0) + s.usd;
  }
  const topSpenders = [
    ...Object.entries(spendByWorkflow).map(([id, usd]) => ({ id, usd })),
    ...Object.entries(spendByProvider).map(([id, usd]) => ({ id: `provider:${id}`, usd })),
  ]
    .sort((a, b) => b.usd - a.usd)
    .slice(0, 10);

  const recs = topSpenders.slice(0, 3).map((t) =>
    draftToRecommendation({
      title: `Reduce spend on ${t.id}`,
      description: `Accumulated $${t.usd.toFixed(4)}. Try smaller models, aggressive caching, batching, or context reduction.`,
      category: "cost",
      impact: "medium",
      confidence: 0.6,
      risk: "low",
      effort: "small",
      estimatedCostSavings: t.usd * 0.3,
    }),
  );

  return {
    id: newId("analysis"),
    analyzer: "costs",
    ranAt: nowMs(),
    findings: { totalSpend: total, spendByProvider, spendByWorkflow, topSpenders },
    recommendations: recs,
  };
}
