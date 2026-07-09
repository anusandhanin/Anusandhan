import { buildLeaderboards } from "./benchmark-leaderboard";
import type { BenchmarkCategory, BenchmarkResult, ModelRef, Recommendation } from "./types";

/** Benchmark-driven provider router. */
export class BenchmarkRouter {
  private table = new Map<BenchmarkCategory, Recommendation>();

  rebuild(results: BenchmarkResult[]) {
    this.table.clear();
    const boards = buildLeaderboards(results);
    for (const [cat, entries] of Object.entries(boards.byCategory)) {
      if (!entries.length) continue;
      const best = entries[0];
      this.table.set(cat as BenchmarkCategory, {
        category: cat as BenchmarkCategory,
        best: best.model,
        composite: best.composite,
        reason: describeReason(best),
        runnersUp: entries.slice(1, 4).map((e) => ({ model: e.model, composite: e.composite })),
      });
    }
  }

  recommend(category: BenchmarkCategory): Recommendation | undefined {
    return this.table.get(category);
  }

  route(category: BenchmarkCategory): ModelRef | undefined {
    return this.table.get(category)?.best;
  }

  routingTable(): Recommendation[] {
    return [...this.table.values()];
  }
}

function describeReason(entry: { accuracy: number; hallucination: number; latencyP95: number; cost: number }): string {
  const bits: string[] = [];
  if (entry.accuracy >= 0.9) bits.push(`${Math.round(entry.accuracy * 100)}% accuracy`);
  if (entry.hallucination <= 0.1) bits.push("low hallucination");
  if (entry.latencyP95 && entry.latencyP95 < 1500) bits.push("fast latency");
  if (entry.cost && entry.cost < 0.01) bits.push("low cost");
  return bits.join(", ") || "best composite score";
}
