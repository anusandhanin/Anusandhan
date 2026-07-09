import { BenchmarkCache } from "./benchmark-cache";
import { heuristicJudge } from "./benchmark-scorer";
import type {
  BenchmarkDataset,
  BenchmarkResult,
  BenchmarkRunSummary,
  Judge,
  ModelRef,
  ProviderInvoker,
  ProviderResponse,
} from "./types";

export interface RunnerOptions {
  invoker: ProviderInvoker;
  judge?: Judge;
  cache?: BenchmarkCache;
  concurrency?: number;
  onResult?: (result: BenchmarkResult) => void;
}

export interface RunRequest {
  models: ModelRef[];
  datasets: BenchmarkDataset[];
}

export interface RunOutcome {
  summary: BenchmarkRunSummary;
  results: BenchmarkResult[];
}

async function pMap<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.max(1, limit) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
    }
  });
  await Promise.all(workers);
  return out;
}

export class BenchmarkRunner {
  private judge: Judge;
  private cache: BenchmarkCache;

  constructor(private opts: RunnerOptions) {
    this.judge = opts.judge ?? heuristicJudge;
    this.cache = opts.cache ?? new BenchmarkCache();
  }

  async run(req: RunRequest): Promise<RunOutcome> {
    const runId = `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const startedAt = Date.now();
    const tasks: Array<{ model: ModelRef; datasetId: string; prompt: BenchmarkDataset["prompts"][number] }> = [];
    for (const dataset of req.datasets) {
      for (const prompt of dataset.prompts) {
        for (const model of req.models) {
          tasks.push({ model, datasetId: dataset.id, prompt });
        }
      }
    }

    let errors = 0;
    const results = await pMap(tasks, this.opts.concurrency ?? 4, async (task) => {
      let response: ProviderResponse;
      const cached = this.cache.get(task.model, task.prompt);
      if (cached) {
        response = cached;
      } else {
        try {
          response = await this.opts.invoker(task.model, task.prompt);
        } catch (err) {
          errors++;
          response = {
            output: "",
            latencyMs: 0,
            error: err instanceof Error ? err.message : String(err),
          };
        }
        this.cache.set(task.model, task.prompt, response);
      }
      const score = await this.judge(task.prompt, response);
      const result: BenchmarkResult = {
        id: `${runId}_${task.datasetId}_${task.prompt.id}_${task.model.provider}_${task.model.model}`,
        runId,
        timestamp: Date.now(),
        model: task.model,
        prompt: task.prompt,
        response,
        score,
      };
      this.opts.onResult?.(result);
      return result;
    });

    const summary: BenchmarkRunSummary = {
      runId,
      startedAt,
      finishedAt: Date.now(),
      datasetIds: req.datasets.map((d) => d.id),
      models: req.models,
      totals: { prompts: tasks.length, results: results.length, errors },
    };
    return { summary, results };
  }
}
