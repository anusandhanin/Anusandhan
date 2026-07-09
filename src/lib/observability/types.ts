/**
 * Raman AI Observability Platform — Shared Types
 * Fully additive. No runtime side effects.
 */

export type ISO8601 = string;
export type UUID = string;

export type MetricKind = "counter" | "gauge" | "histogram" | "summary";

export interface MetricPoint {
  name: string;
  kind: MetricKind;
  value: number;
  timestamp: ISO8601;
  tags?: Record<string, string | number | boolean>;
}

export interface TokenUsage {
  prompt?: number;
  completion?: number;
  cached?: number;
  reasoning?: number;
  embedding?: number;
  image?: number;
  audio?: number;
  video?: number;
  total?: number;
}

export interface CostBreakdown {
  currency: "USD" | "INR" | "CREDITS";
  amount: number;
  perToken?: number;
  provider?: string;
  agent?: string;
  studentId?: string;
  workflowId?: string;
}

export interface Span {
  spanId: UUID;
  traceId: UUID;
  parentSpanId?: UUID;
  name: string;
  kind:
    | "request"
    | "workflow"
    | "agent"
    | "llm"
    | "tool"
    | "db"
    | "cache"
    | "evaluation"
    | "response"
    | "custom";
  startTime: ISO8601;
  endTime?: ISO8601;
  durationMs?: number;
  status: "ok" | "error" | "cancelled" | "pending";
  attributes?: Record<string, unknown>;
  inputs?: unknown;
  outputs?: unknown;
  tokens?: TokenUsage;
  cost?: CostBreakdown;
  errors?: Array<{ message: string; type?: string; stack?: string }>;
  logs?: Array<{ timestamp: ISO8601; message: string; level?: string }>;
  version?: string;
  environment?: string;
  correlationIds?: Record<string, string>;
}

export interface Trace {
  traceId: UUID;
  rootSpanId: UUID;
  spans: Span[];
  startTime: ISO8601;
  endTime?: ISO8601;
  durationMs?: number;
  status: Span["status"];
}

export type ObservabilityEventType =
  | "prompt.created"
  | "workflow.started"
  | "workflow.finished"
  | "provider.selected"
  | "provider.fallback"
  | "cache.hit"
  | "cache.miss"
  | "retry"
  | "evaluation.complete"
  | "student.session.opened"
  | "student.session.finished"
  | "mock_test.submitted"
  | "quiz.completed"
  | "recommendation.generated"
  | "reward.granted"
  | "certificate.issued"
  | "notification.sent"
  | "knowledge_graph.updated"
  | "agent.started"
  | "agent.crashed"
  | "agent.restarted"
  | "deployment"
  | "migration"
  | "config.changed"
  | "custom";

export interface ObservabilityEvent {
  id: UUID;
  type: ObservabilityEventType;
  timestamp: ISO8601;
  traceId?: UUID;
  spanId?: UUID;
  actor?: { kind: "student" | "agent" | "system" | "admin"; id?: string };
  payload?: Record<string, unknown>;
  tags?: Record<string, string>;
}

export interface AlertRule {
  id: string;
  name: string;
  metric: string;
  operator: ">" | "<" | ">=" | "<=" | "==" | "!=";
  threshold: number;
  windowSeconds: number;
  channels: AlertChannel[];
  enabled: boolean;
  severity: "info" | "warning" | "critical";
}

export type AlertChannel =
  | { kind: "email"; to: string }
  | { kind: "slack"; webhook: string }
  | { kind: "discord"; webhook: string }
  | { kind: "teams"; webhook: string }
  | { kind: "sms"; to: string }
  | { kind: "push"; topic: string }
  | { kind: "webhook"; url: string }
  | { kind: "pagerduty"; routingKey: string }
  | { kind: "opsgenie"; apiKey: string };

export interface AlertFiring {
  ruleId: string;
  firedAt: ISO8601;
  value: number;
  severity: AlertRule["severity"];
  message: string;
}

export type ExporterName =
  | "otel"
  | "prometheus"
  | "grafana"
  | "datadog"
  | "honeycomb"
  | "jaeger"
  | "zipkin"
  | "cloudwatch"
  | "bigquery"
  | "snowflake"
  | "clickhouse"
  | "posthog"
  | "mixpanel"
  | "amplitude";

export interface RetentionPolicy {
  rawEventsDays: number;
  metricsYears: number;
  aggregatedForever: boolean;
  auditForever: boolean;
  reportsForever: boolean;
  replayDataDays: number;
}
