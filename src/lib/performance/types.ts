/**
 * Raman Performance Optimization Engine — shared types.
 * Fully additive. No runtime side-effects.
 */

export type OptimizationMode = "manual" | "semi" | "auto";

export type Subsystem =
  | "workforce"
  | "workflow"
  | "event-bus"
  | "knowledge-graph"
  | "queue"
  | "provider"
  | "evaluation"
  | "vector-search"
  | "api-gateway"
  | "cache"
  | "scheduler"
  | "retry"
  | "cost"
  | "latency";

export interface PerformanceSnapshot {
  timestamp: string;
  cpuPct?: number;
  memoryMB?: number;
  queueDepth?: number;
  workflowDurationMs?: number;
  nodeDurationMs?: number;
  llmLatencyMs?: number;
  llmThroughput?: number;
  providerLatencyMs?: number;
  promptTokens?: number;
  completionTokens?: number;
  embeddingLatencyMs?: number;
  searchLatencyMs?: number;
  apiLatencyMs?: number;
  dbLatencyMs?: number;
  cacheHitRatio?: number;
  cacheMisses?: number;
  retries?: number;
  failures?: number;
  timeouts?: number;
  errorRate?: number;
  studentResponseMs?: number;
  requestLatencyMs?: number;
  workflowCompletionRate?: number;
  costPerRequest?: number;
  costPerWorkflow?: number;
  costPerStudent?: number;
  tokensPerWorkflow?: number;
  tokensPerProvider?: number;
  agentExecutionMs?: number;
  averageParallelism?: number;
  concurrency?: number;
  tags?: Record<string, string>;
}

export interface OptimizationContext {
  subsystem: Subsystem;
  snapshot: PerformanceSnapshot;
  mode: OptimizationMode;
  budgetUSD?: number;
  latencyTargetMs?: number;
  tenant?: string;
}

export interface Recommendation {
  id: string;
  subsystem: Subsystem;
  title: string;
  rationale: string;
  action: OptimizationAction;
  impact: "low" | "medium" | "high";
  difficulty: "easy" | "medium" | "hard";
  expectedSavingsUSD?: number;
  expectedLatencyReductionMs?: number;
  confidence: number; // 0..1
  risk: "low" | "medium" | "high";
}

export type OptimizationAction =
  | { kind: "switch-model"; from: string; to: string }
  | { kind: "route-provider"; provider: string; trafficPct: number }
  | { kind: "adjust-cache"; scope: string; ttlMs?: number; enabled?: boolean }
  | { kind: "parallelize"; nodes: string[] }
  | { kind: "merge-nodes"; nodes: string[] }
  | { kind: "adjust-topk"; from: number; to: number }
  | { kind: "compress-prompt"; ratio: number }
  | { kind: "adjust-workers"; queue: string; workers: number }
  | { kind: "adjust-retry"; policy: RetryPolicy }
  | { kind: "batch"; operation: string; size: number }
  | { kind: "prewarm"; scope: string }
  | { kind: "custom"; payload: Record<string, unknown> };

export interface RetryPolicy {
  attempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  jitter: boolean;
  strategy: "exponential" | "linear" | "constant";
  circuitBreakerFailures?: number;
  fallbackProvider?: string;
}

export interface OptimizationResult {
  id: string;
  appliedAt: string;
  action: OptimizationAction;
  subsystem: Subsystem;
  before: Partial<PerformanceSnapshot>;
  after?: Partial<PerformanceSnapshot>;
  status: "applied" | "rolled-back" | "pending" | "failed";
  reason?: string;
}

export interface SimulationResult {
  action: OptimizationAction;
  predictedLatencyMs?: number;
  predictedCostUSD?: number;
  predictedAccuracy?: number;
  predictedThroughput?: number;
  confidence: number;
}

export interface Prediction {
  metric: keyof PerformanceSnapshot;
  horizonSeconds: number;
  value: number;
  confidence: number;
  detectedAt: string;
}

export interface OptimizationPolicy {
  mode: OptimizationMode;
  safety: SafetyLimits;
  targetLatencyMs?: number;
  targetCostUSD?: number;
  allowedActions?: OptimizationAction["kind"][];
}

export interface SafetyLimits {
  minEvaluationScore: number;
  minAccuracy: number;
  maxHallucinationRate: number;
  maxFailureRate: number;
  maxLatencyRegressionPct: number;
  maxBudgetUSD?: number;
  minStudentSatisfaction?: number;
}

export const DEFAULT_SAFETY: SafetyLimits = {
  minEvaluationScore: 0.85,
  minAccuracy: 0.85,
  maxHallucinationRate: 0.05,
  maxFailureRate: 0.02,
  maxLatencyRegressionPct: 10,
};
