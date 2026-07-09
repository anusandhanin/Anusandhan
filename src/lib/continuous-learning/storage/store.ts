import type {
  CostSample,
  EvaluationSample,
  FailureSample,
  KnowledgeGraphSample,
  ObservabilitySample,
  OptimizationRecord,
  PromptSample,
  ProviderSample,
  Recommendation,
  SecuritySample,
  UserBehaviorSample,
  WorkflowRunSample,
} from "../shared/types";

/**
 * In-memory storage for the Continuous Learning Platform.
 * Pluggable persistence can implement the same shape and back it with
 * Postgres, Supabase, or another store.
 */
export class LearningStore {
  userBehavior: UserBehaviorSample[] = [];
  workflowRuns: WorkflowRunSample[] = [];
  prompts: PromptSample[] = [];
  providers: ProviderSample[] = [];
  evaluations: EvaluationSample[] = [];
  failures: FailureSample[] = [];
  knowledgeGraph: KnowledgeGraphSample[] = [];
  costs: CostSample[] = [];
  observability: ObservabilitySample[] = [];
  security: SecuritySample[] = [];
  recommendations: Recommendation[] = [];
  optimizations: OptimizationRecord[] = [];

  constructor(private capacity = 50_000) {}

  private cap<T>(list: T[]): T[] {
    if (list.length > this.capacity) list.splice(0, list.length - this.capacity);
    return list;
  }

  addUserBehavior(s: UserBehaviorSample | UserBehaviorSample[]) {
    this.userBehavior.push(...toArr(s));
    this.cap(this.userBehavior);
  }
  addWorkflowRun(s: WorkflowRunSample | WorkflowRunSample[]) {
    this.workflowRuns.push(...toArr(s));
    this.cap(this.workflowRuns);
  }
  addPromptSample(s: PromptSample | PromptSample[]) {
    this.prompts.push(...toArr(s));
    this.cap(this.prompts);
  }
  addProviderSample(s: ProviderSample | ProviderSample[]) {
    this.providers.push(...toArr(s));
    this.cap(this.providers);
  }
  addEvaluation(s: EvaluationSample | EvaluationSample[]) {
    this.evaluations.push(...toArr(s));
    this.cap(this.evaluations);
  }
  addFailure(s: FailureSample | FailureSample[]) {
    this.failures.push(...toArr(s));
    this.cap(this.failures);
  }
  addKnowledgeGraph(s: KnowledgeGraphSample | KnowledgeGraphSample[]) {
    this.knowledgeGraph.push(...toArr(s));
    this.cap(this.knowledgeGraph);
  }
  addCost(s: CostSample | CostSample[]) {
    this.costs.push(...toArr(s));
    this.cap(this.costs);
  }
  addObservability(s: ObservabilitySample | ObservabilitySample[]) {
    this.observability.push(...toArr(s));
    this.cap(this.observability);
  }
  addSecurity(s: SecuritySample | SecuritySample[]) {
    this.security.push(...toArr(s));
    this.cap(this.security);
  }

  saveRecommendations(recs: Recommendation[]) {
    this.recommendations.push(...recs);
    this.cap(this.recommendations);
  }

  updateRecommendation(id: string, patch: Partial<Recommendation>): Recommendation | undefined {
    const idx = this.recommendations.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    this.recommendations[idx] = { ...this.recommendations[idx], ...patch };
    return this.recommendations[idx];
  }

  saveOptimization(record: OptimizationRecord) {
    this.optimizations.push(record);
    this.cap(this.optimizations);
  }
}

function toArr<T>(x: T | T[]): T[] {
  return Array.isArray(x) ? x : [x];
}
