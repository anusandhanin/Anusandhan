import type { AnalysisResult, SecuritySample } from "../../shared/types";
import { draftToRecommendation, newId, nowMs } from "../../shared/util";

export interface SecurityFindings {
  totalIncidents: number;
  byKind: Record<string, number>;
  criticals: SecuritySample[];
}

export function analyzeSecurity(samples: SecuritySample[]): AnalysisResult<SecurityFindings> {
  const byKind: Record<string, number> = {};
  for (const s of samples) byKind[s.kind] = (byKind[s.kind] ?? 0) + 1;
  const criticals = samples.filter((s) => s.severity === "critical" || s.severity === "high");
  const recs = criticals.slice(0, 5).map((c) =>
    draftToRecommendation({
      title: `Investigate ${c.kind} incident`,
      description: `${c.severity.toUpperCase()} on ${c.target ?? "unknown target"}: ${c.detail ?? ""}`,
      category: "security",
      impact: c.severity === "critical" ? "critical" : "high",
      confidence: 0.85,
      risk: "high",
      effort: "medium",
    }),
  );
  return {
    id: newId("analysis"),
    analyzer: "security",
    ranAt: nowMs(),
    findings: { totalIncidents: samples.length, byKind, criticals },
    recommendations: recs,
  };
}
