// Shared type definitions for the Continuous Learning Platform.
// Additive, in-process, provider-agnostic.

export type Severity = "info" | "low" | "medium" | "high" | "critical";
export type Priority = "P4" | "P3" | "P2" | "P1" | "P0";
export type Risk = "low" | "medium" | "high";
export type Effort = "trivial" | "small" | "medium" | "large";
export type LoopCadence = "daily" | "weekly" | "monthly" | "quarterly";

export type RecommendationCategory =
  | "user-behavior"
  | "workflow"
  | "prompt"
  | "provider"
  | "evaluation"
  | "cost"
  | "latency"
  | "failure"
  | "knowledge-graph"
  | "security"
  | "observability"
  | "cache";

export type RecommendationStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "deployed"
  | "rolled-back"
  | "experimenting";

export interface Recommendation {
  id: string;
  createdAt: number;
  title: string;
  description: string;
  category: RecommendationCategory;
  priority: Priority;
  impact: Severity;
  confidence: number; // 0..1
  risk: Risk;
  effort: Effort;
  affectedAgents?: string[];
  affectedWorkflows?: string[];
  affectedPrompts?: string[];
  affectedProviders?: string[];
  estimatedCostSavings?: number;
  estimatedQualityGain?: number;
  estimatedLatencyReduction?: number;
  exampleFix?: string;
  status: RecommendationStatus;
  score?: number;
  metadata?: Record<string, unknown>;
}

export interface AnalysisResult<T = unknown> {
  id: string;
  analyzer: string;
  ranAt: number;
  findings: T;
  recommendations: Recommendation[];
}

export interface UserBehaviorSample {
  userId: string;
  sessionId?: string;
  workflowId?: string;
  event: string;
  timestamp: number;
  durationMs?: number;
  succeeded?: boolean;
  metadata?: Record<string, unknown>;
}

export interface WorkflowRunSample {
  runId: string;
  workflowId: string;
  nodeId?: string;
  startedAt: number;
  finishedAt: number;
  waitingMs?: number;
  retries?: number;
  queueDelayMs?: number;
  cacheHit?: boolean;
  tokensIn?: number;
  tokensOut?: number;
  provider?: string;
  succeeded: boolean;
  cost?: number;
  errorCode?: string;
}

export interface PromptSample {
  promptId: string;
  version: string;
  provider?: string;
  evaluationScore?: number;   // 0..1
  hallucinationRate?: number; // 0..1
  userSatisfaction?: number;  // 0..1
  latencyMs?: number;
  tokens?: number;
  temperature?: number;
  sampledAt: number;
}

export interface ProviderSample {
  provider: string;
  model?: string;
  task?: string;
  accuracy?: number;
  latencyMs?: number;
  cost?: number;
  hallucination?: number;
  jsonValidity?: number;
  streamQuality?: number;
  timeoutRate?: number;
  sampledAt: number;
}

export interface EvaluationSample {
  evaluationId: string;
  target: "prompt" | "workflow" | "provider" | "agent";
  targetId: string;
  score: number; // 0..1
  regressed?: boolean;
  sampledAt: number;
}

export interface FailureSample {
  runId: string;
  workflowId?: string;
  nodeId?: string;
  errorCode: string;
  message?: string;
  provider?: string;
  timestamp: number;
  retries?: number;
}

export interface KnowledgeGraphSample {
  entityId: string;
  duplicates?: number;
  isolated?: boolean;
  confidence?: number;
  unused?: boolean;
  sampledAt: number;
}

export interface CostSample {
  workflowId?: string;
  provider?: string;
  usd: number;
  tokens?: number;
  sampledAt: number;
}

export interface ObservabilitySample {
  metric: string;
  value: number;
  sampledAt: number;
  tags?: Record<string, string>;
}

export interface SecuritySample {
  kind: "permission" | "injection" | "suspicious" | "secret" | "unsafe-output";
  severity: Severity;
  target?: string;
  detail?: string;
  sampledAt: number;
}

export interface TrendPoint {
  bucket: string;
  value: number;
}

export interface TrendSeries {
  metric: string;
  points: TrendPoint[];
  direction: "up" | "down" | "flat";
  changePct: number;
}

export type LearningEventName =
  | "learning.analysis.completed"
  | "recommendation.generated"
  | "optimization.started"
  | "optimization.completed"
  | "optimization.failed"
  | "experiment.started"
  | "experiment.completed"
  | "experiment.winner.selected"
  | "workflow.optimized"
  | "prompt.optimized"
  | "provider.optimized";

export interface LearningEvent<T = unknown> {
  id: string;
  name: LearningEventName;
  timestamp: number;
  payload: T;
}

export interface ExperimentConfig {
  id: string;
  name: string;
  hypothesis: string;
  strategy: "ab" | "multivariate" | "shadow" | "canary";
  targetRecommendationId?: string;
  variants: Array<{ id: string; label: string; weight: number }>;
  minSamples?: number;
  successMetric: string;
  autoAdopt?: boolean;
  guardrails?: { minConfidence?: number; maxRegressionPct?: number };
}

export interface ExperimentResult {
  experimentId: string;
  startedAt: number;
  finishedAt?: number;
  winner?: string;
  variantScores: Record<string, { samples: number; metric: number }>;
  adopted: boolean;
  reason?: string;
}

export interface OptimizationRecord {
  id: string;
  recommendationId: string;
  deployedAt: number;
  rolledBackAt?: number;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  status: "deployed" | "rolled-back" | "failed";
  reason?: string;
}
