import { analyzeCosts } from "./analyzers/costs/analyze";
import { analyzeEvaluations } from "./analyzers/evaluations/analyze";
import { analyzeFailures } from "./analyzers/failures/analyze";
import { analyzeKnowledgeGraph } from "./analyzers/knowledge-graph/analyze";
import { analyzeLatency, analyzeObservability } from "./analyzers/latency/analyze";
import { analyzePrompts } from "./analyzers/prompts/analyze";
import { analyzeProviders } from "./analyzers/providers/analyze";
import { analyzeSecurity } from "./analyzers/security/analyze";
import { analyzeUserBehavior } from "./analyzers/user-behavior/analyze";
import { analyzeWorkflows } from "./analyzers/workflows/analyze";
import { buildLearningDashboard } from "./dashboards/learning";
import { LearningEventBus } from "./events/bus";
import { ExperimentManager, type MetricSampler } from "./experiments/manager";
import { OptimizationManager, type DeployOptions } from "./optimization/manager";
import { prioritize, type PrioritizationWeights } from "./recommendations/prioritize";
import { buildExecutiveReport, type ExecutiveReport } from "./reports/executive";
import { LearningScheduler } from "./scheduler/loops";
import type { AnalysisResult, ExperimentConfig, LoopCadence, Recommendation } from "./shared/types";
import { LearningStore } from "./storage/store";
import { buildTrend } from "./trend-analysis/trend";

export interface PlatformAnalysis {
  ranAt: number;
  analyses: AnalysisResult[];
  recommendations: Recommendation[];
}

export class ContinuousLearningPlatform {
  readonly store = new LearningStore();
  readonly events = new LearningEventBus();
  readonly experiments = new ExperimentManager(this.events);
  readonly optimizations = new OptimizationManager(this.store, this.events);
  readonly scheduler = new LearningScheduler();

  // ---- Ingestion ----
  ingest = {
    userBehavior: this.store.addUserBehavior.bind(this.store),
    workflowRun: this.store.addWorkflowRun.bind(this.store),
    prompt: this.store.addPromptSample.bind(this.store),
    provider: this.store.addProviderSample.bind(this.store),
    evaluation: this.store.addEvaluation.bind(this.store),
    failure: this.store.addFailure.bind(this.store),
    knowledgeGraph: this.store.addKnowledgeGraph.bind(this.store),
    cost: this.store.addCost.bind(this.store),
    observability: this.store.addObservability.bind(this.store),
    security: this.store.addSecurity.bind(this.store),
  };

  // ---- Analyzers ----
  analyzePlatform(): PlatformAnalysis {
    const analyses: AnalysisResult[] = [
      analyzeUserBehavior(this.store.userBehavior),
      analyzeWorkflows(this.store.workflowRuns),
      analyzePrompts(this.store.prompts),
      analyzeProviders(this.store.providers),
      analyzeEvaluations(this.store.evaluations),
      analyzeCosts(this.store.costs),
      analyzeLatency(this.store.observability),
      analyzeObservability(this.store.observability),
      analyzeFailures(this.store.failures),
      analyzeKnowledgeGraph(this.store.knowledgeGraph),
      analyzeSecurity(this.store.security),
    ];
    const recommendations = prioritize(analyses.flatMap((a) => a.recommendations));
    this.store.saveRecommendations(recommendations);
    for (const rec of recommendations) this.events.emit("recommendation.generated", { rec });
    this.events.emit("learning.analysis.completed", { count: analyses.length });
    return { ranAt: Date.now(), analyses, recommendations };
  }

  analyzeWorkflow() {
    return analyzeWorkflows(this.store.workflowRuns);
  }
  analyzePrompts() {
    return analyzePrompts(this.store.prompts);
  }
  analyzeProviders() {
    return analyzeProviders(this.store.providers);
  }
  analyzeKnowledgeGraph() {
    return analyzeKnowledgeGraph(this.store.knowledgeGraph);
  }

  // ---- Recommendation lifecycle ----
  generateRecommendations(weights?: PrioritizationWeights): Recommendation[] {
    const analysis = this.analyzePlatform();
    return prioritize(analysis.recommendations, weights);
  }

  approveRecommendation(id: string): Recommendation | undefined {
    return this.store.updateRecommendation(id, { status: "approved" });
  }

  rejectRecommendation(id: string): Recommendation | undefined {
    return this.store.updateRecommendation(id, { status: "rejected" });
  }

  deployOptimization(id: string, opts?: DeployOptions) {
    return this.optimizations.deploy(id, opts);
  }

  rollbackOptimization(id: string, opts?: DeployOptions) {
    return this.optimizations.rollback(id, opts);
  }

  // ---- Experiments ----
  runOptimizationExperiment(config: ExperimentConfig, sampler: MetricSampler) {
    const cfg = this.experiments.start(config);
    return this.experiments.evaluate(cfg.id, sampler);
  }

  // ---- Reports & dashboards ----
  generateExecutiveReport(cadence: LoopCadence = "weekly"): ExecutiveReport {
    const analysis = this.analyzePlatform();
    const trends = [
      buildTrend(
        this.store.costs.map((c) => ({ timestamp: c.sampledAt, value: c.usd })),
        { metricName: "cost.usd" },
      ),
      buildTrend(
        this.store.evaluations.map((e) => ({ timestamp: e.sampledAt, value: e.score })),
        { metricName: "evaluation.score" },
      ),
    ];
    return buildExecutiveReport({
      cadence,
      analyses: analysis.analyses,
      recommendations: analysis.recommendations,
      trends,
    });
  }

  dashboard() {
    return buildLearningDashboard(this.store);
  }

  scheduleLoop(cadence: LoopCadence) {
    return this.scheduler.schedule(cadence, () => {
      this.analyzePlatform();
    });
  }
}

let singleton: ContinuousLearningPlatform | undefined;
export function getContinuousLearning(): ContinuousLearningPlatform {
  if (!singleton) singleton = new ContinuousLearningPlatform();
  return singleton;
}
