import type { AnalysisResult, KnowledgeGraphSample } from "../../shared/types";
import { draftToRecommendation, newId, nowMs } from "../../shared/util";

export interface KnowledgeGraphFindings {
  totalEntities: number;
  duplicates: number;
  isolatedNodes: number;
  lowConfidence: number;
  unused: number;
}

export function analyzeKnowledgeGraph(samples: KnowledgeGraphSample[]): AnalysisResult<KnowledgeGraphFindings> {
  const findings: KnowledgeGraphFindings = {
    totalEntities: samples.length,
    duplicates: samples.reduce((s, e) => s + (e.duplicates ?? 0), 0),
    isolatedNodes: samples.filter((e) => e.isolated).length,
    lowConfidence: samples.filter((e) => (e.confidence ?? 1) < 0.5).length,
    unused: samples.filter((e) => e.unused).length,
  };
  const recs = [];
  if (findings.duplicates > 5)
    recs.push(
      draftToRecommendation({
        title: "Merge duplicate knowledge graph entities",
        description: `${findings.duplicates} duplicates detected. Run entity resolution and merge.`,
        category: "knowledge-graph",
        impact: "medium",
        confidence: 0.7,
        risk: "low",
        effort: "small",
      }),
    );
  if (findings.isolatedNodes > 5)
    recs.push(
      draftToRecommendation({
        title: "Connect isolated knowledge graph nodes",
        description: `${findings.isolatedNodes} isolated nodes. Re-run relationship extraction.`,
        category: "knowledge-graph",
        impact: "low",
        confidence: 0.6,
        risk: "low",
        effort: "small",
      }),
    );
  if (findings.lowConfidence > 0)
    recs.push(
      draftToRecommendation({
        title: "Recalculate confidence for weak nodes",
        description: `${findings.lowConfidence} nodes below 0.5 confidence.`,
        category: "knowledge-graph",
        impact: "low",
        confidence: 0.55,
        risk: "low",
        effort: "trivial",
      }),
    );
  return {
    id: newId("analysis"),
    analyzer: "knowledge-graph",
    ranAt: nowMs(),
    findings,
    recommendations: recs,
  };
}
