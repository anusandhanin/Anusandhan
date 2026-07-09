export type CheckStatus = "pass" | "warn" | "fail" | "skip";

export interface CheckResult {
  id: string;
  name: string;
  status: CheckStatus;
  durationMs: number;
  message?: string;
  details?: Record<string, unknown>;
}

export interface ValidationReport {
  category: string;
  status: CheckStatus;
  checks: CheckResult[];
  startedAt: string;
  finishedAt: string;
}

export type CheckFn = () => Promise<CheckResult> | CheckResult;

export interface Probe {
  id: string;
  name: string;
  run: CheckFn;
}

export type DeploymentStage =
  | "preflight"
  | "validation"
  | "smoke"
  | "canary"
  | "rollout"
  | "post-deploy"
  | "complete"
  | "rolled-back";

export interface CanaryStep {
  percent: number;
  holdMs?: number;
}

export interface CanaryThresholds {
  maxErrorRate?: number;
  maxLatencyP95Ms?: number;
  maxCostDeltaPct?: number;
  minEvaluationScore?: number;
}

export interface CanaryMetrics {
  errorRate: number;
  latencyP95Ms: number;
  costDeltaPct: number;
  evaluationScore: number;
}

export interface FeatureFlag {
  key: string;
  enabled: boolean;
  rollout?: {
    percent?: number;
    userGroups?: string[];
    organizations?: string[];
    regions?: string[];
    betaUsers?: string[];
  };
}

export interface DeploymentContext {
  deploymentId: string;
  version: string;
  commitSha: string;
  environment: "production" | "staging" | "preview";
  actor: string;
  startedAt: string;
}

export interface DeploymentReport {
  context: DeploymentContext;
  stage: DeploymentStage;
  validations: ValidationReport[];
  smoke: ValidationReport | null;
  canary: { step: CanaryStep; metrics: CanaryMetrics; aborted: boolean }[];
  featureFlags: FeatureFlag[];
  postDeploy: ValidationReport | null;
  rolledBack: boolean;
  rollbackReason?: string;
  durationMs: number;
  score: number;
}

export interface AuditEntry {
  timestamp: string;
  actor: string;
  action: string;
  service?: string;
  version?: string;
  details?: Record<string, unknown>;
}
