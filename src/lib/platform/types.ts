/**
 * Platform — canonical shared types & module contract.
 */

export type HealthStatus = "healthy" | "degraded" | "down" | "unknown";

export type HealthReport = {
  status: HealthStatus;
  checked_at: string;
  latency_ms?: number;
  message?: string;
  details?: Record<string, unknown>;
};

export type ModuleVersion = {
  name: string;
  version: string;
  schema_version?: string;
  api_version?: string;
};

export type Capability = {
  name: string;
  enabled: boolean;
  description?: string;
};

export type MetricPoint = {
  name: string;
  value: number;
  unit?: string;
  tags?: Record<string, string>;
  taken_at: string;
};

/** Canonical shape every platform module must implement. */
export interface PlatformModule {
  name: string;
  health(): Promise<HealthReport> | HealthReport;
  metrics(): Promise<MetricPoint[]> | MetricPoint[];
  configuration(): Record<string, unknown>;
  version(): ModuleVersion;
  capabilities(): Capability[];
}

export type Environment = "development" | "testing" | "staging" | "production";

export type CorrelationIds = {
  request_id: string;
  correlation_id: string;
  workflow_id?: string;
  execution_id?: string;
  trace_id?: string;
  span_id?: string;
  user_id?: string;
  tenant_id?: string;
};
