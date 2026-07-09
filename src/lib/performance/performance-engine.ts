import type { OptimizationAction, OptimizationContext, OptimizationPolicy, OptimizationResult, PerformanceSnapshot, Prediction, Recommendation, SimulationResult, Subsystem } from "./types";
import { DEFAULT_SAFETY } from "./types";
import { TelemetryBuffer } from "./telemetry/buffer";
import { Predictor } from "./prediction/predictor";
import { recommend } from "./recommendations/engine";
import { simulate } from "./simulation/simulator";
import { Optimizer } from "./optimizer";
import { evaluateSafety, derivePctChange, type SafetyEvalInput } from "./rules/safety";
import { ABTester } from "./analytics/ab-test";

export interface EngineConfig {
  policy?: Partial<OptimizationPolicy>;
  telemetryCapacity?: number;
}

export class PerformanceOptimizationEngine {
  readonly telemetry: TelemetryBuffer;
  readonly predictor = new Predictor();
  readonly optimizer = new Optimizer();
  readonly abTester = new ABTester();
  policy: OptimizationPolicy;

  constructor(config: EngineConfig = {}) {
    this.telemetry = new TelemetryBuffer(config.telemetryCapacity ?? 5000);
    this.policy = {
      mode: "semi",
      safety: DEFAULT_SAFETY,
      ...config.policy,
    };
  }

  observe(snapshot: PerformanceSnapshot) {
    this.telemetry.push(snapshot);
    (Object.keys(snapshot) as (keyof PerformanceSnapshot)[]).forEach((k) => {
      const v = snapshot[k];
      if (typeof v === "number") this.predictor.observe(k, v);
    });
  }

  generateRecommendations(subsystem?: Subsystem): Recommendation[] {
    const latest = this.telemetry.latest(1)[0];
    if (!latest) return [];
    const all = recommend(latest);
    return subsystem ? all.filter((r) => r.subsystem === subsystem) : all;
  }

  predictPerformance(metric: keyof PerformanceSnapshot, horizonSeconds = 300): Prediction | null {
    return this.predictor.predict(metric, horizonSeconds);
  }

  simulateOptimization(action: OptimizationAction): SimulationResult {
    return simulate(action);
  }

  async optimize(action: OptimizationAction, ctx: OptimizationContext): Promise<OptimizationResult> {
    if (this.policy.mode === "manual") {
      return {
        id: `pending_${Date.now().toString(36)}`,
        appliedAt: new Date().toISOString(),
        action,
        subsystem: ctx.subsystem,
        before: ctx.snapshot,
        status: "pending",
        reason: "manual mode — requires operator approval",
      };
    }
    if (this.policy.allowedActions && !this.policy.allowedActions.includes(action.kind)) {
      return this.reject(action, ctx, `action ${action.kind} not in allowedActions`);
    }
    return this.optimizer.apply(action, ctx);
  }

  /** Evaluate result after `after` snapshot lands; rolls back if unsafe. */
  reviewResult(result: OptimizationResult, after: PerformanceSnapshot, evalInput: SafetyEvalInput = {}): OptimizationResult {
    const pct = derivePctChange(result.before as PerformanceSnapshot, after, "requestLatencyMs");
    const verdict = evaluateSafety({ ...evalInput, latencyPctChange: pct }, this.policy.safety);
    if (!verdict.ok) {
      return this.optimizer.rollback(result.id, `safety violations: ${verdict.violations.join(", ")}`) ?? result;
    }
    return { ...result, after };
  }

  runABTest = this.abTester.start.bind(this.abTester);
  recordABTest = this.abTester.record.bind(this.abTester);
  decideABTest = this.abTester.decide.bind(this.abTester);
  rollbackOptimization = (id: string, reason: string) => this.optimizer.rollback(id, reason);

  private reject(action: OptimizationAction, ctx: OptimizationContext, reason: string): OptimizationResult {
    return {
      id: `rej_${Date.now().toString(36)}`,
      appliedAt: new Date().toISOString(),
      action,
      subsystem: ctx.subsystem,
      before: ctx.snapshot,
      status: "failed",
      reason,
    };
  }
}
