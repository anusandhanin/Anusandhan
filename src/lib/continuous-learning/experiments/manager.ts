import type { LearningEventBus } from "../events/bus";
import type { ExperimentConfig, ExperimentResult } from "../shared/types";
import { avg, newId, nowMs } from "../shared/util";

export type MetricSampler = (variantId: string) => Promise<number> | number;

export class ExperimentManager {
  private running = new Map<string, ExperimentConfig>();

  constructor(private events: LearningEventBus) {}

  start(config: ExperimentConfig): ExperimentConfig {
    const cfg: ExperimentConfig = { ...config, id: config.id || newId("exp") };
    this.running.set(cfg.id, cfg);
    this.events.emit("experiment.started", { experiment: cfg });
    return cfg;
  }

  async evaluate(experimentId: string, sampler: MetricSampler, samplesPerVariant?: number): Promise<ExperimentResult> {
    const cfg = this.running.get(experimentId);
    if (!cfg) throw new Error(`Experiment ${experimentId} not started`);
    const n = samplesPerVariant ?? cfg.minSamples ?? 20;
    const variantScores: ExperimentResult["variantScores"] = {};
    for (const variant of cfg.variants) {
      const samples: number[] = [];
      for (let i = 0; i < n; i++) samples.push(await sampler(variant.id));
      variantScores[variant.id] = { samples: samples.length, metric: avg(samples) };
    }
    const ranked = Object.entries(variantScores).sort((a, b) => b[1].metric - a[1].metric);
    const [winnerId, winnerScore] = ranked[0];
    const baseline = variantScores[cfg.variants[0].id]?.metric ?? 0;
    const guard = cfg.guardrails ?? {};
    const regressionPct = baseline === 0 ? 0 : ((winnerScore.metric - baseline) / baseline) * 100;
    const passesGuardrails =
      (!guard.minConfidence || winnerScore.samples >= n) &&
      (!guard.maxRegressionPct || regressionPct >= -guard.maxRegressionPct);
    const adopted = !!(cfg.autoAdopt && passesGuardrails && winnerId !== cfg.variants[0].id);

    const result: ExperimentResult = {
      experimentId,
      startedAt: nowMs(),
      finishedAt: nowMs(),
      winner: winnerId,
      variantScores,
      adopted,
      reason: adopted ? "winner outperformed baseline within guardrails" : "no adoption",
    };
    this.events.emit("experiment.completed", { result });
    if (adopted) this.events.emit("experiment.winner.selected", { result });
    this.running.delete(experimentId);
    return result;
  }
}
