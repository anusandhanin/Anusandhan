/**
 * Raman Performance Optimization Engine
 *
 * Additive, in-process performance layer providing:
 *   - Telemetry buffer + predictor
 *   - Heuristic recommender
 *   - Pluggable optimizer with rollback
 *   - Analytic simulator
 *   - Safety rules
 *   - A/B testing
 *   - Parallel/dependency planners
 *   - Periodic scheduler
 *
 * Usage:
 *   import { getPerformanceEngine } from "@/lib/performance";
 *   const engine = getPerformanceEngine();
 *   engine.observe({ timestamp: new Date().toISOString(), llmLatencyMs: 1200 });
 *   const recs = engine.generateRecommendations();
 */

export * from "./types";
export { TelemetryBuffer } from "./telemetry/buffer";
export { Predictor } from "./prediction/predictor";
export { recommend } from "./recommendations/engine";
export { simulate } from "./simulation/simulator";
export { Optimizer, type Applier } from "./optimizer";
export { evaluateSafety, derivePctChange, type SafetyEvalInput, type SafetyVerdict } from "./rules/safety";
export { ABTester, type ABExperiment, type ExperimentSpec } from "./analytics/ab-test";
export { parallelMap, planWaves, type DependencyNode } from "./parallel/planner";
export { OptimizationScheduler } from "./scheduler";
export { PerformanceOptimizationEngine, type EngineConfig } from "./performance-engine";

import { PerformanceOptimizationEngine } from "./performance-engine";
import type { OptimizationAction, OptimizationContext } from "./types";

let _default: PerformanceOptimizationEngine | null = null;

export function getPerformanceEngine(): PerformanceOptimizationEngine {
  if (!_default) _default = new PerformanceOptimizationEngine();
  return _default;
}

// Convenience façade matching the requested API surface.
export const optimizePlatform = (ctx: OptimizationContext, action: OptimizationAction) =>
  getPerformanceEngine().optimize(action, ctx);
export const optimizeWorkflow = optimizePlatform;
export const optimizeProviderRouting = optimizePlatform;
export const optimizeModelSelection = optimizePlatform;
export const optimizeTokenUsage = optimizePlatform;
export const optimizeCache = optimizePlatform;
export const optimizeEmbeddings = optimizePlatform;
export const optimizeQueue = optimizePlatform;
export const optimizeScheduler = optimizePlatform;
export const optimizeRetries = optimizePlatform;
export const predictPerformance = (metric: Parameters<PerformanceOptimizationEngine["predictPerformance"]>[0], horizon?: number) =>
  getPerformanceEngine().predictPerformance(metric, horizon);
export const simulateOptimization = (action: OptimizationAction) =>
  getPerformanceEngine().simulateOptimization(action);
export const generateRecommendations = (subsystem?: Parameters<PerformanceOptimizationEngine["generateRecommendations"]>[0]) =>
  getPerformanceEngine().generateRecommendations(subsystem);
export const runABTest: PerformanceOptimizationEngine["runABTest"] = (id, name, control, variant) =>
  getPerformanceEngine().runABTest(id, name, control, variant);
export const rollbackOptimization = (id: string, reason: string) =>
  getPerformanceEngine().rollbackOptimization(id, reason);
