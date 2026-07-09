import type { AnalysisResult, ProviderSample } from "../../shared/types";
import { avg, draftToRecommendation, newId, nowMs } from "../../shared/util";

export interface ProviderRanking {
  provider: string;
  model?: string;
  task?: string;
  accuracy: number;
  latencyMs: number;
  cost: number;
  hallucination: number;
  composite: number;
}

export interface ProviderFindings {
  rankings: ProviderRanking[];
  bestPerTask: Record<string, ProviderRanking>;
  timeoutOffenders: ProviderRanking[];
}

export function analyzeProviders(samples: ProviderSample[]): AnalysisResult<ProviderFindings> {
  const groups = new Map<string, ProviderSample[]>();
  for (const s of samples) {
    const key = `${s.provider}::${s.model ?? "-"}::${s.task ?? "*"}`;
    const bucket = groups.get(key) ?? [];
    bucket.push(s);
    groups.set(key, bucket);
  }

  const rankings: ProviderRanking[] = [];
  for (const [key, list] of groups) {
    const [provider, model, task] = key.split("::");
    const accuracy = avg(list.map((s) => s.accuracy ?? 0));
    const latencyMs = avg(list.map((s) => s.latencyMs ?? 0));
    const cost = avg(list.map((s) => s.cost ?? 0));
    const hallucination = avg(list.map((s) => s.hallucination ?? 0));
    const composite =
      0.5 * accuracy -
      0.2 * hallucination -
      0.15 * norm(latencyMs, 5000) -
      0.15 * norm(cost, 0.05);
    rankings.push({
      provider,
      model: model === "-" ? undefined : model,
      task: task === "*" ? undefined : task,
      accuracy,
      latencyMs,
      cost,
      hallucination,
      composite,
    });
  }
  rankings.sort((a, b) => b.composite - a.composite);

  const bestPerTask: Record<string, ProviderRanking> = {};
  for (const r of rankings) {
    const key = r.task ?? "general";
    if (!bestPerTask[key]) bestPerTask[key] = r;
  }

  const timeoutOffenders = rankings.filter((r) => {
    const src = samples.filter((s) => s.provider === r.provider && s.model === r.model);
    return avg(src.map((s) => s.timeoutRate ?? 0)) > 0.05;
  });

  const recs = [];
  for (const [task, best] of Object.entries(bestPerTask)) {
    recs.push(
      draftToRecommendation({
        title: `Route "${task}" to ${best.provider}${best.model ? ` / ${best.model}` : ""}`,
        description: `Best composite score (${best.composite.toFixed(3)}) with accuracy ${(best.accuracy * 100).toFixed(1)}% and latency ${best.latencyMs.toFixed(0)}ms.`,
        category: "provider",
        impact: "medium",
        confidence: 0.75,
        risk: "low",
        effort: "trivial",
        affectedProviders: [best.provider],
        estimatedQualityGain: best.accuracy,
      }),
    );
  }
  for (const t of timeoutOffenders) {
    recs.push(
      draftToRecommendation({
        title: `Add fallback for unstable provider ${t.provider}`,
        description: `Timeout rate above 5%. Configure automatic fallback and reduce concurrency.`,
        category: "provider",
        impact: "high",
        confidence: 0.7,
        risk: "low",
        effort: "small",
        affectedProviders: [t.provider],
      }),
    );
  }

  return {
    id: newId("analysis"),
    analyzer: "providers",
    ranAt: nowMs(),
    findings: { rankings, bestPerTask, timeoutOffenders },
    recommendations: recs,
  };
}

function norm(v: number, ref: number): number {
  if (!ref) return 0;
  return Math.min(1, v / ref);
}
