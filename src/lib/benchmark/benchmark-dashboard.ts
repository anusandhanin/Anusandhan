import { buildLeaderboards } from "./benchmark-leaderboard";
import { aggregate } from "./benchmark-report";
import type { BenchmarkCategory, BenchmarkResult, LeaderboardEntry, ProviderAggregate } from "./types";

export interface DashboardData {
  overall: LeaderboardEntry[];
  byCategory: Record<string, LeaderboardEntry[]>;
  radar: Array<{ model: string; axes: Record<string, number> }>;
  costVsAccuracy: Array<{ model: string; cost: number; accuracy: number }>;
  latencyHistogram: Array<{ bucket: string; count: number }>;
  heatmap: Array<{ model: string; category: BenchmarkCategory; score: number }>;
}

export function buildDashboard(results: BenchmarkResult[]): DashboardData {
  const boards = buildLeaderboards(results);
  const aggs = aggregate(results);

  const radar = aggs.map((a: ProviderAggregate) => ({
    model: `${a.model.provider}/${a.model.model}`,
    axes: {
      accuracy: a.accuracy,
      reasoning: a.reasoning,
      formatting: a.formatting,
      completeness: a.completeness,
      reliability: 1 - a.errorRate,
      lowHallucination: 1 - a.hallucination,
    },
  }));

  const costVsAccuracy = aggs.map((a) => ({
    model: `${a.model.provider}/${a.model.model}`,
    cost: a.cost,
    accuracy: a.accuracy,
  }));

  const buckets = ["<500", "500-1000", "1000-2000", "2000-5000", ">5000"];
  const counts = new Array(buckets.length).fill(0);
  for (const r of results) {
    const l = r.response.latencyMs || 0;
    const idx = l < 500 ? 0 : l < 1000 ? 1 : l < 2000 ? 2 : l < 5000 ? 3 : 4;
    counts[idx]++;
  }
  const latencyHistogram = buckets.map((bucket, i) => ({ bucket, count: counts[i] }));

  const heatmap: DashboardData["heatmap"] = [];
  for (const [cat, entries] of Object.entries(boards.byCategory)) {
    for (const e of entries) {
      heatmap.push({
        model: `${e.model.provider}/${e.model.model}`,
        category: cat as BenchmarkCategory,
        score: e.composite,
      });
    }
  }

  return { overall: boards.overall, byCategory: boards.byCategory, radar, costVsAccuracy, latencyHistogram, heatmap };
}
