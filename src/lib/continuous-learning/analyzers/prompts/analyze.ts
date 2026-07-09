import type { AnalysisResult, PromptSample } from "../../shared/types";
import { avg, draftToRecommendation, newId, nowMs } from "../../shared/util";

export interface PromptFindings {
  totalPrompts: number;
  weakPrompts: Array<{ promptId: string; version: string; score: number }>;
  hallucinationHotspots: Array<{ promptId: string; rate: number }>;
  averageSatisfaction: number;
}

export function analyzePrompts(samples: PromptSample[]): AnalysisResult<PromptFindings> {
  const byPromptVersion = new Map<string, PromptSample[]>();
  for (const s of samples) {
    const key = `${s.promptId}::${s.version}`;
    const bucket = byPromptVersion.get(key) ?? [];
    bucket.push(s);
    byPromptVersion.set(key, bucket);
  }

  const weakPrompts = [...byPromptVersion.entries()]
    .map(([key, list]) => {
      const [promptId, version] = key.split("::");
      return { promptId, version, score: avg(list.map((s) => s.evaluationScore ?? 0)) };
    })
    .filter((p) => p.score > 0 && p.score < 0.6)
    .sort((a, b) => a.score - b.score)
    .slice(0, 10);

  const hallucinationHotspots = [...byPromptVersion.entries()]
    .map(([key, list]) => {
      const [promptId] = key.split("::");
      return { promptId, rate: avg(list.map((s) => s.hallucinationRate ?? 0)) };
    })
    .filter((p) => p.rate > 0.15)
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 10);

  const findings: PromptFindings = {
    totalPrompts: byPromptVersion.size,
    weakPrompts,
    hallucinationHotspots,
    averageSatisfaction: avg(samples.map((s) => s.userSatisfaction ?? 0)),
  };

  const recs = [];
  for (const p of weakPrompts.slice(0, 5)) {
    recs.push(
      draftToRecommendation({
        title: `Rewrite low-scoring prompt ${p.promptId}@${p.version}`,
        description: `Evaluation score ${p.score.toFixed(2)}. Consider adding few-shot examples, tightening instructions, and clarifying output schema.`,
        category: "prompt",
        impact: "high",
        confidence: 0.65,
        risk: "low",
        effort: "small",
        affectedPrompts: [p.promptId],
        estimatedQualityGain: 0.6 - p.score,
        exampleFix: `Add explicit output schema, 2 few-shot examples, and a "cite sources" instruction.`,
      }),
    );
  }
  for (const h of hallucinationHotspots.slice(0, 5)) {
    recs.push(
      draftToRecommendation({
        title: `Reduce hallucinations in ${h.promptId}`,
        description: `Average hallucination rate ${(h.rate * 100).toFixed(1)}%. Ground the prompt with retrieval, lower temperature, or add verification.`,
        category: "prompt",
        impact: "high",
        confidence: 0.7,
        risk: "medium",
        effort: "medium",
        affectedPrompts: [h.promptId],
      }),
    );
  }
  return {
    id: newId("analysis"),
    analyzer: "prompts",
    ranAt: nowMs(),
    findings,
    recommendations: recs,
  };
}
