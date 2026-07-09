// Shared types for the Beta Readiness Platform.
// Additive, in-process, provider-agnostic. Every check is a pure function
// returning a CheckResult so the engine can compose them freely.

export type Severity = "info" | "low" | "medium" | "high" | "critical";
export type Status = "pass" | "warn" | "fail" | "skipped";

export type ReadinessCategory =
  | "security"
  | "performance"
  | "load"
  | "providers"
  | "recovery"
  | "cache"
  | "evaluation"
  | "knowledge-graph"
  | "events"
  | "workflow"
  | "monitoring"
  | "cost"
  | "accessibility"
  | "documentation";

export interface Finding {
  id: string;
  severity: Severity;
  message: string;
  remediation?: string;
  metadata?: Record<string, unknown>;
}

export interface CheckResult {
  id: string;
  name: string;
  category: ReadinessCategory;
  status: Status;
  score: number; // 0..1
  durationMs: number;
  findings: Finding[];
  gates?: string[]; // launch-gate identifiers this check contributes to
  metadata?: Record<string, unknown>;
}

export interface Check {
  id: string;
  name: string;
  category: ReadinessCategory;
  critical?: boolean;
  gates?: string[];
  run(ctx: CheckContext): Promise<CheckResult> | CheckResult;
}

export interface CheckContext {
  now: number;
  env: "development" | "staging" | "production";
  probes: Probes;
  config: BetaConfig;
}

/**
 * Probes are pluggable adapters that gather signals from real subsystems.
 * Tests and CI supply mocks; production wiring calls the real integrations.
 */
export interface Probes {
  security?: () => Promise<SecuritySignals> | SecuritySignals;
  performance?: () => Promise<PerformanceSignals> | PerformanceSignals;
  load?: () => Promise<LoadSignals> | LoadSignals;
  providers?: () => Promise<ProviderSignals> | ProviderSignals;
  recovery?: () => Promise<RecoverySignals> | RecoverySignals;
  cache?: () => Promise<CacheSignals> | CacheSignals;
  evaluation?: () => Promise<EvaluationSignals> | EvaluationSignals;
  knowledgeGraph?: () => Promise<KnowledgeGraphSignals> | KnowledgeGraphSignals;
  events?: () => Promise<EventReplaySignals> | EventReplaySignals;
  workflows?: () => Promise<WorkflowReplaySignals> | WorkflowReplaySignals;
  monitoring?: () => Promise<MonitoringSignals> | MonitoringSignals;
  cost?: () => Promise<CostSignals> | CostSignals;
  accessibility?: () => Promise<AccessibilitySignals> | AccessibilitySignals;
  documentation?: () => Promise<DocumentationSignals> | DocumentationSignals;
}

export interface SecuritySignals {
  auth: boolean;
  rbac: boolean;
  jwtValidation: boolean;
  sessionSecure: boolean;
  rateLimit: boolean;
  secretsManaged: boolean;
  promptInjectionGuard: boolean;
  sqlInjectionSafe: boolean;
  xssSafe: boolean;
  csrfSafe: boolean;
  ssrfSafe: boolean;
  fileUploadValidated: boolean;
  webhookSignatureVerified: boolean;
  signedUrls: boolean;
  auditLogs: boolean;
  encryptionAtRest: boolean;
  encryptionInTransit: boolean;
  criticalVulns: number;
  highVulns: number;
  mediumVulns: number;
  lowVulns: number;
}

export interface PerformanceSignals {
  apiP95Ms: number;
  workflowP95Ms: number;
  aiP95Ms: number;
  dbP95Ms: number;
  kgLookupP95Ms: number;
  embeddingP95Ms: number;
  streamingTokensPerSec: number;
  cacheHitRate: number;
  coldStartMs: number;
  parallelSpeedup: number; // 1 = none, 2 = 2x, ...
}

export interface LoadTier {
  users: number;
  p95Ms: number;
  throughputRps: number;
  errorRate: number;
  cpuPct: number;
  memMb: number;
}

export interface LoadSignals {
  tiers: LoadTier[];
  slaP95Ms: number;
  slaMaxErrorRate: number;
}

export interface ProviderStatus {
  name: string;
  healthy: boolean;
  failoverOk: boolean;
  supportsStreaming: boolean;
  supportsStructuredOutput: boolean;
  supportsTools: boolean;
  supportsEmbeddings: boolean;
}

export interface ProviderSignals {
  providers: ProviderStatus[];
  fallbackOrder: string[];
  chaosDrillPassed: boolean;
}

export interface RecoverySignals {
  crashRecoveryOk: boolean;
  workerRestartOk: boolean;
  queueRecoveryOk: boolean;
  providerOutageOk: boolean;
  dbTimeoutOk: boolean;
  cacheFailureOk: boolean;
  replayDeterministic: boolean;
  idempotencyOk: boolean;
}

export interface CacheSignals {
  redisOk: boolean;
  memoryOk: boolean;
  vectorOk: boolean;
  embeddingOk: boolean;
  aiResponseOk: boolean;
  invalidationOk: boolean;
  expirationOk: boolean;
  warmupOk: boolean;
  evictionOk: boolean;
  consistencyOk: boolean;
  hitRate: number;
}

export interface EvaluationSignals {
  totalCases: number;
  passed: number;
  hallucinationRate: number;
  consistency: number;
  regressions: number;
  categoryScores: Record<string, number>;
}

export interface KnowledgeGraphSignals {
  entityIntegrity: number;    // 0..1
  brokenReferences: number;
  cycles: number;
  duplicates: number;
  embeddingCoverage: number;  // 0..1
  searchAccuracy: number;     // 0..1
  missingEdges: number;
  missingNodes: number;
  vectorIndexHealthy: boolean;
}

export interface EventReplaySignals {
  totalEvents: number;
  deterministic: number;      // count
  duplicatesHandled: boolean;
  orderingCorrect: boolean;
  recoveryOk: boolean;
  idempotencyOk: boolean;
}

export interface WorkflowReplaySignals {
  totalWorkflows: number;
  outputsConsistent: number;
  regressions: number;
  avgLatencyMs: number;
}

export interface MonitoringSignals {
  openTelemetry: boolean;
  metrics: boolean;
  logs: boolean;
  traces: boolean;
  alerts: boolean;
  dashboards: boolean;
  errorReporting: boolean;
  healthEndpoint: boolean;
  heartbeat: boolean;
  pager: boolean;
  slack: boolean;
}

export interface CostSignals {
  monthlyProjectionUsd: Record<string, number>; // scale label -> usd
  budgetUsd: number;
  breakdown: Record<string, number>;
}

export interface AccessibilitySignals {
  wcagLevel: "A" | "AA" | "AAA" | "none";
  keyboardNav: boolean;
  focusOrder: boolean;
  contrastOk: boolean;
  ariaLabels: boolean;
  screenReader: boolean;
  responsive: boolean;
  touchTargets: boolean;
  motionReduced: boolean;
  contrastFailures: number;
  ariaIssues: number;
}

export interface DocumentationSignals {
  readme: boolean;
  architecture: boolean;
  apiDocs: boolean;
  developerGuide: boolean;
  deploymentGuide: boolean;
  envVars: boolean;
  providerSetup: boolean;
  workflowDocs: boolean;
  knowledgeGraphDocs: boolean;
  evaluationDocs: boolean;
  testingDocs: boolean;
  troubleshooting: boolean;
  changelog: boolean;
}

export interface CategoryWeight {
  category: ReadinessCategory | "reliability";
  weight: number; // 0..1, summing to ~1 with reliability composed
}

export interface BetaConfig {
  minOverallScore?: number;   // default 0.9
  minCategoryScore?: number;  // default 0.8
  blockOnCritical?: boolean;  // default true
  weights?: CategoryWeight[];
  budgetUsd?: number;
  slaP95Ms?: number;
  slaMaxErrorRate?: number;
}

export interface BetaReport {
  ranAt: number;
  env: CheckContext["env"];
  overallScore: number;
  status: "PASS" | "BLOCKED";
  categoryScores: Record<ReadinessCategory, number>;
  results: CheckResult[];
  reasons: string[];
  gatesTriggered: string[];
  certificate?: string;
}
