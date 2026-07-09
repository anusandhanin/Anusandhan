export * from "./shared/types";
export * from "./shared/util";
export * from "./events/bus";
export * from "./storage/store";
export * from "./analyzers/user-behavior/analyze";
export * from "./analyzers/workflows/analyze";
export * from "./analyzers/prompts/analyze";
export * from "./analyzers/providers/analyze";
export * from "./analyzers/evaluations/analyze";
export * from "./analyzers/costs/analyze";
export * from "./analyzers/latency/analyze";
export * from "./analyzers/failures/analyze";
export * from "./analyzers/knowledge-graph/analyze";
export * from "./analyzers/security/analyze";
export * from "./recommendations/prioritize";
export * from "./optimization/manager";
export * from "./experiments/manager";
export * from "./trend-analysis/trend";
export * from "./reports/executive";
export * from "./dashboards/learning";
export * from "./scheduler/loops";
export * from "./platform";

// Flat façade matching the requested API surface.
import { getContinuousLearning } from "./platform";
import type { ExperimentConfig, LoopCadence } from "./shared/types";
import type { MetricSampler } from "./experiments/manager";
import type { DeployOptions } from "./optimization/manager";

export const analyzePlatform = () => getContinuousLearning().analyzePlatform();
export const analyzeWorkflow = () => getContinuousLearning().analyzeWorkflow();
export const analyzePrompts = () => getContinuousLearning().analyzePrompts();
export const analyzeProviders = () => getContinuousLearning().analyzeProviders();
export const analyzeKnowledgeGraph = () => getContinuousLearning().analyzeKnowledgeGraph();
export const generateRecommendations = () => getContinuousLearning().generateRecommendations();
export const approveRecommendation = (id: string) => getContinuousLearning().approveRecommendation(id);
export const rejectRecommendation = (id: string) => getContinuousLearning().rejectRecommendation(id);
export const deployOptimization = (id: string, opts?: DeployOptions) =>
  getContinuousLearning().deployOptimization(id, opts);
export const rollbackOptimization = (id: string, opts?: DeployOptions) =>
  getContinuousLearning().rollbackOptimization(id, opts);
export const runOptimizationExperiment = (config: ExperimentConfig, sampler: MetricSampler) =>
  getContinuousLearning().runOptimizationExperiment(config, sampler);
export const generateExecutiveReport = (cadence?: LoopCadence) =>
  getContinuousLearning().generateExecutiveReport(cadence);
