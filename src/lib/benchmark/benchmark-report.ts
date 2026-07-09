import type {
  BenchmarkCategory,
  BenchmarkResult,
  LeaderboardEntry,
  ModelRef,
  ProviderAggregate,
} from "./types";

const modelKey = (m: ModelRef) => `${m.provider}::${m.model}`;

function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

function avg(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function aggregate(
  results: BenchmarkResult[],
  category?: BenchmarkCategory,
): ProviderAggregate[] {
  const scoped = category ? results.filter((r) => r.prompt.category === category) : results;
  const groups = new Map<string, BenchmarkResult[]>();
  for (const r of scoped) {
    const key = modelKey(r.model);
    const list = groups.get(key) ?? [];
    list.push(r);
    groups.set(key, list);
  }

  const out: ProviderAggregate[] = [];
  for (const [, list] of groups) {
    const latencies = list.map((r) => r.response.latencyMs || 0);
    const errors = list.filter((r) => !!r.response.error).length;
    const retries = list.reduce((s, r) => s + (r.response.retries ?? 0), 0);
    const timeouts = list.filter((r) => r.response.timedOut).length;
    const malformed = list.filter((r) => r.response.malformedJson).length;

    out.push({
      model: list[0].model,
      category,
      samples: list.length,
      accuracy: avg(list.map((r) => r.score.accuracy)),
      reasoning: avg(list.map((r) => r.score.reasoning ?? 0)),
      hallucination: avg(list.map((r) => r.score.hallucination ?? 0)),
      formatting: avg(list.map((r) => r.score.formatting ?? 0)),
      completeness: avg(list.map((r) => r.score.completeness ?? 0)),
      latencyP50: percentile(latencies, 50),
      latencyP95: percentile(latencies, 95),
      latencyP99: percentile(latencies, 99),
      tokensIn: list.reduce((s, r) => s + (r.response.inputTokens ?? 0), 0),
      tokensOut: list.reduce((s, r) => s + (r.response.outputTokens ?? 0), 0),
      cost: list.reduce((s, r) => s + (r.response.cost ?? 0), 0),
      errorRate: errors / list.length,
      retryRate: retries / list.length,
      timeoutRate: timeouts / list.length,
      malformedJsonRate: malformed / list.length,
    });
  }
  return out;
}

export interface CompositeWeights {
  accuracy?: number;
  reasoning?: number;
  formatting?: number;
  completeness?: number;
  hallucination?: number; // penalty
  latency?: number;       // penalty (normalized against max)
  cost?: number;          // penalty (normalized against max)
  reliability?: number;
}

const DEFAULT_WEIGHTS: Required<CompositeWeights> = {
  accuracy: 0.35,
  reasoning: 0.15,
  formatting: 0.05,
  completeness: 0.1,
  hallucination: 0.15,
  latency: 0.1,
  cost: 0.05,
  reliability: 0.05,
};

export function compositeScore(
  agg: ProviderAggregate,
  maxLatency: number,
  maxCost: number,
  weights: CompositeWeights = {},
): number {
  const w = { ...DEFAULT_WEIGHTS, ...weights };
  const latencyPenalty = maxLatency ? agg.latencyP95 / maxLatency : 0;
  const costPenalty = maxCost ? agg.cost / maxCost : 0;
  const reliability = 1 - agg.errorRate;
  const score =
    w.accuracy * agg.accuracy +
    w.reasoning * agg.reasoning +
    w.formatting * agg.formatting +
    w.completeness * agg.completeness +
    w.reliability * reliability -
    w.hallucination * agg.hallucination -
    w.latency * latencyPenalty -
    w.cost * costPenalty;
  return Math.max(0, Math.min(1, score));
}

export function leaderboard(
  results: BenchmarkResult[],
  category?: BenchmarkCategory,
  weights?: CompositeWeights,
): LeaderboardEntry[] {
  const aggs = aggregate(results, category);
  const maxLat = Math.max(1, ...aggs.map((a) => a.latencyP95));
  const maxCost = Math.max(1, ...aggs.map((a) => a.cost));
  const scored = aggs
    .map((a) => ({ ...a, composite: compositeScore(a, maxLat, maxCost, weights), rank: 0 }))
    .sort((a, b) => b.composite - a.composite);
  scored.forEach((entry, i) => (entry.rank = i + 1));
  return scored;
}
