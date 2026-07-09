/**
 * Observability shared types (Prompt 21.2).
 *
 * Additive: consumed by logger, telemetry, metrics, health, and diagnostics.
 * No behaviour is exported from this file — types only.
 */

export type Environment = "development" | "preview" | "production";

export type HealthStatus = "healthy" | "degraded" | "unavailable";

export interface HealthCheckResult {
  name: string;
  status: HealthStatus;
  latencyMs?: number;
  detail?: string;
}

export interface AggregateHealth {
  status: HealthStatus;
  checks: HealthCheckResult[];
  generatedAt: string;
}

export type NormalizedErrorCategory =
  | "provider"
  | "rate_limit"
  | "credits"
  | "validation"
  | "timeout"
  | "network"
  | "config"
  | "unknown";

export interface NormalizedError {
  category: NormalizedErrorCategory;
  message: string;
  code?: string;
  status?: number;
  provider?: string;
  route?: string;
  correlationId?: string;
  timestamp: string;
}

export interface AITelemetryEvent {
  operation: "text" | "structured" | "embedding";
  provider: string;
  model: string;
  routingScore?: number;
  attempts: number;
  failoverCount: number;
  latencyMs: number;
  streamingMs?: number;
  inputTokens?: number;
  outputTokens?: number;
  estimatedCostUsd: number;
  cacheHit: boolean;
  rateLimited: boolean;
  structuredOk?: boolean;
  errorCategory?: NormalizedErrorCategory;
  userId?: string;
  feature?: string;
  correlationId?: string;
  requestId?: string;
  timestamp: string;
}

export interface CostBucketKey {
  scope: "user" | "provider" | "model" | "feature" | "day" | "month";
  key: string;
}

export interface CostAggregate {
  scope: CostBucketKey["scope"];
  key: string;
  requests: number;
  totalCostUsd: number;
  inputTokens: number;
  outputTokens: number;
}

export interface LatencyStats {
  count: number;
  avg: number;
  p95: number;
  p99: number;
  max: number;
}

export interface ProviderStats {
  provider: string;
  requests: number;
  failures: number;
  failovers: number;
  cacheHits: number;
  rateLimits: number;
  estimatedCostUsd: number;
  latency: LatencyStats;
  topModels: Array<{ model: string; requests: number }>;
}

export interface MetricsSnapshot {
  window: { fromMs: number; toMs: number; retainedEvents: number; capacity: number };
  totals: {
    requests: number;
    failures: number;
    cacheHits: number;
    cacheMisses: number;
    rateLimits: number;
    failovers: number;
    estimatedCostUsd: number;
  };
  latency: {
    request: LatencyStats;
    ai: LatencyStats;
    embedding: LatencyStats;
    streaming: LatencyStats;
  };
  providers: ProviderStats[];
  recentErrors: NormalizedError[];
  costs: {
    perUser: CostAggregate[];
    perProvider: CostAggregate[];
    perModel: CostAggregate[];
    perFeature: CostAggregate[];
    perDay: CostAggregate[];
    perMonth: CostAggregate[];
  };
}

export interface RequestContext {
  requestId: string;
  correlationId: string;
  route?: string;
  method?: string;
  userId?: string;
  sessionId?: string;
  startedAt: number;
}
