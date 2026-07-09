import type { AnalysisResult, LoopCadence, Recommendation, TrendSeries } from "../shared/types";
import { nowMs } from "../shared/util";

export interface ExecutiveReport {
  generatedAt: number;
  cadence: LoopCadence;
  headline: string;
  sections: Array<{
    title: string;
    body: string;
    metrics?: Record<string, number>;
  }>;
  topRecommendations: Recommendation[];
  trends: TrendSeries[];
}

export function buildExecutiveReport(input: {
  cadence: LoopCadence;
  analyses: AnalysisResult[];
  recommendations: Recommendation[];
  trends?: TrendSeries[];
}): ExecutiveReport {
  const { cadence, analyses, recommendations, trends } = input;
  const top = [...recommendations].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 10);
  const sections = analyses.map((a) => ({
    title: `Analyzer: ${a.analyzer}`,
    body: `Generated ${a.recommendations.length} recommendation(s).`,
    metrics: flattenMetrics(a.findings),
  }));
  const headline =
    top.length === 0
      ? "Platform is healthy. No high-impact recommendations."
      : `${top.length} improvement opportunities detected (top: ${top[0].title}).`;
  return {
    generatedAt: nowMs(),
    cadence,
    headline,
    sections,
    topRecommendations: top,
    trends: trends ?? [],
  };
}

function flattenMetrics(obj: unknown, prefix = ""): Record<string, number> {
  const out: Record<string, number> = {};
  if (!obj || typeof obj !== "object") return out;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "number") out[key] = v;
    else if (v && typeof v === "object" && !Array.isArray(v)) Object.assign(out, flattenMetrics(v, key));
  }
  return out;
}
