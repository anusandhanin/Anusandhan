/**
 * Raman Workflow & Event Infrastructure — canonical types & contracts.
 * Fully additive. In-memory reference implementations live in sibling files.
 */

export type WorkflowType =
  | "sequential"
  | "parallel"
  | "conditional"
  | "long_running"
  | "streaming"
  | "scheduled"
  | "manual"
  | "background"
  | "nested"
  | "composable";

export type WorkflowStatus =
  | "created"
  | "queued"
  | "scheduled"
  | "running"
  | "paused"
  | "waiting"
  | "retrying"
  | "completed"
  | "cancelled"
  | "failed"
  | "dead_letter"
  | "archived";

export type StageStatus =
  | "pending"
  | "running"
  | "succeeded"
  | "failed"
  | "skipped"
  | "compensated"
  | "cancelled";

export type EventCategory =
  | "student"
  | "ai"
  | "knowledge_graph"
  | "evaluation"
  | "workflow"
  | "notification"
  | "admin"
  | "provider"
  | "system"
  | (string & {});

export type EventPriority = "low" | "normal" | "high" | "critical";

export type EventStatus =
  | "pending"
  | "delivered"
  | "failed"
  | "dead_letter"
  | "replayed";

export type RetryStrategy = "immediate" | "linear" | "exponential";

export type RetryPolicy = {
  strategy: RetryStrategy;
  max_attempts: number;
  initial_delay_ms: number;
  max_delay_ms?: number;
  jitter?: boolean;
  retry_on?: string[];
  provider_failover?: boolean;
};

export type FailurePolicy = "fail_workflow" | "skip" | "compensate" | "manual";

export type StageDefinition<TIn = unknown, TOut = unknown> = {
  name: string;
  version?: string;
  depends_on?: string[];
  timeout_ms?: number;
  retry_policy?: RetryPolicy;
  parallel_group?: string;
  failure_policy?: FailurePolicy;
  rollback?: (ctx: StageExecutionContext<TIn, TOut>) => Promise<void> | void;
  metrics?: string[];
  hooks?: StageHooks<TIn, TOut>;
  run: (ctx: StageExecutionContext<TIn>) => Promise<TOut> | TOut;
};

export type StageHooks<TIn = unknown, TOut = unknown> = {
  before?: (ctx: StageExecutionContext<TIn>) => Promise<void> | void;
  after?: (ctx: StageExecutionContext<TIn, TOut>) => Promise<void> | void;
  onSuccess?: (ctx: StageExecutionContext<TIn, TOut>) => Promise<void> | void;
  onFailure?: (ctx: StageExecutionContext<TIn> & { error: unknown }) => Promise<void> | void;
  onRetry?: (ctx: StageExecutionContext<TIn> & { attempt: number }) => Promise<void> | void;
  onCancel?: (ctx: StageExecutionContext<TIn>) => Promise<void> | void;
};

export type WorkflowHooks = {
  before?: (exec: WorkflowExecution) => Promise<void> | void;
  after?: (exec: WorkflowExecution) => Promise<void> | void;
  onSuccess?: (exec: WorkflowExecution) => Promise<void> | void;
  onFailure?: (exec: WorkflowExecution) => Promise<void> | void;
  onRetry?: (exec: WorkflowExecution & { attempt: number }) => Promise<void> | void;
  onCancel?: (exec: WorkflowExecution) => Promise<void> | void;
};

export type WorkflowDefinition = {
  id: string;
  name: string;
  type: WorkflowType;
  version: string;
  pipeline_version?: string;
  schema_version?: string;
  stages: StageDefinition[];
  retry_policy?: RetryPolicy;
  hooks?: WorkflowHooks;
  middleware?: string[];
  metadata?: Record<string, unknown>;
};

export type WorkflowPlan = {
  workflow_id: string;
  version: string;
  type: WorkflowType;
  stages: Array<{ name: string; depends_on: string[]; parallel_group?: string }>;
  parallel_groups: string[][];
};

export type StageExecutionContext<TIn = unknown, TOut = unknown> = {
  execution_id: string;
  workflow_id: string;
  correlation_id: string;
  stage: string;
  attempt: number;
  input: TIn;
  output?: TOut;
  metadata: Record<string, unknown>;
  emit: (event: Omit<EventRecord, "id" | "timestamp" | "status">) => Promise<void>;
  logger: (msg: string, data?: Record<string, unknown>) => void;
};

export type StageExecution = {
  name: string;
  version?: string;
  status: StageStatus;
  attempts: number;
  started_at?: string;
  ended_at?: string;
  duration_ms?: number;
  error?: string;
  output?: unknown;
};

export type WorkflowExecution = {
  execution_id: string;
  workflow_id: string;
  workflow_version: string;
  correlation_id: string;
  idempotency_key?: string;
  fingerprint?: string;
  type: WorkflowType;
  status: WorkflowStatus;
  created_at: string;
  started_at?: string;
  ended_at?: string;
  duration_ms?: number;
  attempts: number;
  input?: unknown;
  output?: unknown;
  error?: string;
  stages: StageExecution[];
  metadata: Record<string, unknown>;
};

export type EventRecord = {
  id: string;
  correlation_id: string;
  workflow_id?: string;
  execution_id?: string;
  timestamp: string;
  category: EventCategory;
  name: string;
  producer?: string;
  consumer?: string;
  payload?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  version: string;
  status: EventStatus;
  priority: EventPriority;
  retry_count: number;
  deliver_at?: string;
};

export type RetryDecision =
  | { retry: true; delay_ms: number; attempt: number }
  | { retry: false; reason: string };

export type DeadLetterEntry = {
  execution_id?: string;
  event_id?: string;
  reason: string;
  moved_at: string;
  payload: unknown;
};

export type MetricsSnapshot = {
  taken_at: string;
  workflows: {
    total: number;
    running: number;
    completed: number;
    failed: number;
    dead_letter: number;
    avg_duration_ms: number;
    success_rate: number;
  };
  events: {
    total: number;
    delivered: number;
    failed: number;
    dead_letter: number;
  };
  queue: { depth: number; scheduled: number };
};

export type HistoryRecord = {
  execution_id: string;
  workflow_id: string;
  correlation_id: string;
  status: WorkflowStatus;
  stages: StageExecution[];
  events: string[]; // event ids
  created_at: string;
  updated_at: string;
};

export type Lock = {
  key: string;
  owner: string;
  acquired_at: string;
  expires_at: string;
};

export type Scheduled = {
  execution_id: string;
  workflow_id: string;
  run_at: string;
  cron?: string;
  priority: EventPriority;
  payload?: unknown;
};

export type Middleware = {
  name: string;
  before?: (exec: WorkflowExecution) => Promise<void> | void;
  after?: (exec: WorkflowExecution) => Promise<void> | void;
};
