import type { LearningEventBus } from "../events/bus";
import type { OptimizationRecord, Recommendation } from "../shared/types";
import { newId, nowMs } from "../shared/util";
import type { LearningStore } from "../storage/store";

export interface DeployOptions {
  autoDeployMaxRisk?: "low" | "medium";
  minConfidence?: number;
  apply?: (rec: Recommendation) => Promise<{ before: Record<string, unknown>; after: Record<string, unknown> }>;
  rollback?: (record: OptimizationRecord) => Promise<void>;
}

export class OptimizationManager {
  constructor(
    private store: LearningStore,
    private events: LearningEventBus,
  ) {}

  async deploy(recommendationId: string, opts: DeployOptions = {}): Promise<OptimizationRecord> {
    const rec = this.store.recommendations.find((r) => r.id === recommendationId);
    if (!rec) throw new Error(`Recommendation ${recommendationId} not found`);
    const minConfidence = opts.minConfidence ?? 0.7;
    if (rec.confidence < minConfidence)
      throw new Error(`Confidence ${rec.confidence.toFixed(2)} below threshold ${minConfidence}`);
    const maxRisk = opts.autoDeployMaxRisk ?? "low";
    if (rec.risk === "high" || (maxRisk === "low" && rec.risk === "medium"))
      throw new Error(`Risk ${rec.risk} exceeds auto-deploy limit ${maxRisk}`);

    this.events.emit("optimization.started", { recommendationId });
    let before: Record<string, unknown> = {};
    let after: Record<string, unknown> = {};
    try {
      if (opts.apply) ({ before, after } = await opts.apply(rec));
      const record: OptimizationRecord = {
        id: newId("opt"),
        recommendationId,
        deployedAt: nowMs(),
        before,
        after,
        status: "deployed",
      };
      this.store.saveOptimization(record);
      this.store.updateRecommendation(recommendationId, { status: "deployed" });
      this.events.emit("optimization.completed", { record });
      return record;
    } catch (err) {
      const record: OptimizationRecord = {
        id: newId("opt"),
        recommendationId,
        deployedAt: nowMs(),
        before,
        after,
        status: "failed",
        reason: err instanceof Error ? err.message : String(err),
      };
      this.store.saveOptimization(record);
      this.events.emit("optimization.failed", { record });
      throw err;
    }
  }

  async rollback(optimizationId: string, opts: DeployOptions = {}): Promise<OptimizationRecord> {
    const record = this.store.optimizations.find((o) => o.id === optimizationId);
    if (!record) throw new Error(`Optimization ${optimizationId} not found`);
    if (opts.rollback) await opts.rollback(record);
    record.status = "rolled-back";
    record.rolledBackAt = nowMs();
    this.store.updateRecommendation(record.recommendationId, { status: "rolled-back" });
    this.events.emit("optimization.completed", { record, rolledBack: true });
    return record;
  }
}
