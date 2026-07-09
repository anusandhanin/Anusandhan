export const WORKFLOW_SCHEMA_VERSION = "1.0" as const;
export const EVENT_SCHEMA_VERSION = "1.0" as const;

export const DEFAULT_STAGE_TIMEOUT_MS = 60_000;
export const DEFAULT_LOCK_TTL_MS = 30_000;
export const DEFAULT_IDEMPOTENCY_WINDOW_MS = 24 * 60 * 60 * 1000;

export const WORKFLOW_EVENTS = {
  Created: "workflow.created",
  Queued: "workflow.queued",
  Started: "workflow.started",
  StageStarted: "workflow.stage.started",
  StageCompleted: "workflow.stage.completed",
  StageFailed: "workflow.stage.failed",
  StageRetried: "workflow.stage.retried",
  StageCompensated: "workflow.stage.compensated",
  Paused: "workflow.paused",
  Resumed: "workflow.resumed",
  Cancelled: "workflow.cancelled",
  Completed: "workflow.completed",
  Failed: "workflow.failed",
  DeadLetter: "workflow.dead_letter",
  Replayed: "workflow.replayed",
} as const;

export type WorkflowEventName =
  (typeof WORKFLOW_EVENTS)[keyof typeof WORKFLOW_EVENTS];
