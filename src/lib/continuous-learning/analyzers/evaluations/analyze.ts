import type { AnalysisResult, EvaluationSample } from "../../shared/types";
import { avg, draftToRecommendation, newId, nowMs } from "../../shared/util";

export interface EvaluationFindings {
  totalEvaluations: number;
  averageScore: number;
  regressions: Array<{ targetId: string; score: number }>;
  topPerformers: Array<{ targetId: string; score: number }>;
}

export function analyzeEvaluations(samples: EvaluationSample[]): AnalysisResult<EvaluationFindings> {
  const grouped = new Map<string, EvaluationSample[]>();
  for (const s of samples) {
    const key = `${s.target}::${s.targetId}`;
    const bucket = grouped.get(key) ?? [];
    bucket.push(s);
    grouped.set(key, bucket);
  }

  const per = [...grouped.entries()].map(([key, list]) => {
    const [, targetId] = key.split("::");
    return { targetId, score: avg(list.map((s) => s.score)), regressed: list.some((s) => s.regressed) };
  });

  const regressions = per.filter((p) => p.regressed).sort((a, b) => a.score - b.score).slice(0, 10);
  const topPerformers = [...per].sort((a, b) => b.score - a.score).slice(0, 10);

  const recs = regressions.map((r) =>
    draftToRecommendation({
      title: `Investigate regression on ${r.targetId}`,
      description: `Evaluation score dropped to ${r.score.toFixed(2)}. Compare recent prompt/provider changes.`,
      category: "evaluation",
      impact: "high",
      confidence: 0.7,
      risk: "low",
      effort: "medium",
    }),
  );

  return {
    id: newId("analysis"),
    analyzer: "evaluations",
    ranAt: nowMs(),
    findings: {
      totalEvaluations: samples.length,
      averageScore: avg(samples.map((s) => s.score)),
      regressions,
      topPerformers,
    },
    recommendations: recs,
  };
}
