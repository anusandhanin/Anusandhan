import type { BenchmarkResult, BenchmarkRunSummary, ModelRef } from "./types";

export interface HistorySnapshot {
  runs: BenchmarkRunSummary[];
  results: BenchmarkResult[];
}

/** Ring-buffered in-memory history store. */
export class BenchmarkHistory {
  private runs: BenchmarkRunSummary[] = [];
  private results: BenchmarkResult[] = [];
  constructor(private capacity = 10_000) {}

  addRun(run: BenchmarkRunSummary) {
    this.runs.push(run);
    if (this.runs.length > 500) this.runs.shift();
  }

  addResults(results: BenchmarkResult[]) {
    this.results.push(...results);
    if (this.results.length > this.capacity) {
      this.results.splice(0, this.results.length - this.capacity);
    }
  }

  listRuns(): BenchmarkRunSummary[] {
    return [...this.runs];
  }

  listResults(): BenchmarkResult[] {
    return [...this.results];
  }

  forModel(model: ModelRef): BenchmarkResult[] {
    return this.results.filter(
      (r) => r.model.provider === model.provider && r.model.model === model.model,
    );
  }

  snapshot(): HistorySnapshot {
    return { runs: [...this.runs], results: [...this.results] };
  }
}
