import { DatasetRegistry, SEED_DATASETS } from "./benchmark-dataset";
import { buildDashboard, type DashboardData } from "./benchmark-dashboard";
import { BenchmarkHistory } from "./benchmark-history";
import { buildLeaderboards, type LeaderboardBundle } from "./benchmark-leaderboard";
import { detectRegressions } from "./benchmark-regression";
import { BenchmarkRouter } from "./benchmark-router";
import { BenchmarkRunner, type RunOutcome } from "./benchmark-runner";
import { heuristicJudge } from "./benchmark-scorer";
import type {
  BenchmarkCategory,
  BenchmarkResult,
  Judge,
  ModelRef,
  ProviderInvoker,
  Recommendation,
  Regression,
} from "./types";

export interface EngineOptions {
  invoker: ProviderInvoker;
  judge?: Judge;
  models?: ModelRef[];
  concurrency?: number;
}

/**
 * High-level façade tying every benchmark subsystem together.
 * All I/O flows through the pluggable `invoker`, so the engine works with
 * any provider layer (Lovable AI Gateway, OpenAI, Gemini, local models, mocks).
 */
export class BenchmarkEngine {
  readonly datasets = new DatasetRegistry();
  readonly history = new BenchmarkHistory();
  readonly router = new BenchmarkRouter();
  private runner: BenchmarkRunner;

  constructor(private opts: EngineOptions) {
    for (const ds of SEED_DATASETS) this.datasets.register(ds);
    this.runner = new BenchmarkRunner({
      invoker: opts.invoker,
      judge: opts.judge ?? heuristicJudge,
      concurrency: opts.concurrency,
    });
  }

  async runBenchmark(input?: {
    models?: ModelRef[];
    categories?: BenchmarkCategory[];
    datasetIds?: string[];
  }): Promise<RunOutcome> {
    const models = input?.models ?? this.opts.models ?? [];
    if (!models.length) throw new Error("BenchmarkEngine.runBenchmark: no models provided");
    const datasets = input?.datasetIds
      ? input.datasetIds.map((id) => this.datasets.get(id)).filter(Boolean) as ReturnType<DatasetRegistry["get"]>[]
      : input?.categories
        ? input.categories.flatMap((c) => this.datasets.byCategory(c))
        : this.datasets.list();
    const outcome = await this.runner.run({ models, datasets: datasets.filter(Boolean) as never });
    this.history.addRun(outcome.summary);
    this.history.addResults(outcome.results);
    this.router.rebuild(this.history.listResults());
    return outcome;
  }

  async runProviderBenchmark(model: ModelRef, categories?: BenchmarkCategory[]): Promise<RunOutcome> {
    return this.runBenchmark({ models: [model], categories });
  }

  compareProviders(models: ModelRef[], category?: BenchmarkCategory) {
    const results = this.history.listResults().filter((r) =>
      models.some((m) => m.provider === r.model.provider && m.model === r.model.model),
    );
    return buildLeaderboards(category ? results.filter((r) => r.prompt.category === category) : results);
  }

  generateLeaderboard(): LeaderboardBundle {
    return buildLeaderboards(this.history.listResults());
  }

  recommendProvider(category: BenchmarkCategory): Recommendation | undefined {
    return this.router.recommend(category);
  }

  getBestModel(category: BenchmarkCategory): ModelRef | undefined {
    return this.router.route(category);
  }

  getBenchmarkHistory(): BenchmarkResult[] {
    return this.history.listResults();
  }

  detectRegressions(previous: BenchmarkResult[], category: BenchmarkCategory): Regression[] {
    return detectRegressions(previous, this.history.listResults(), category);
  }

  dashboard(): DashboardData {
    return buildDashboard(this.history.listResults());
  }
}

let singleton: BenchmarkEngine | undefined;

export function createBenchmarkEngine(opts: EngineOptions): BenchmarkEngine {
  return new BenchmarkEngine(opts);
}

export function getBenchmarkEngine(opts?: EngineOptions): BenchmarkEngine {
  if (!singleton) {
    if (!opts) {
      throw new Error(
        "getBenchmarkEngine: first call must provide EngineOptions (invoker required).",
      );
    }
    singleton = new BenchmarkEngine(opts);
  }
  return singleton;
}
