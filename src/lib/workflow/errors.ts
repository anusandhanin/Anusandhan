export class WorkflowError extends Error {
  code: string;
  recoverable: boolean;
  cause_?: unknown;
  constructor(message: string, code = "WORKFLOW_ERROR", recoverable = false, cause?: unknown) {
    super(message);
    this.name = "WorkflowError";
    this.code = code;
    this.recoverable = recoverable;
    this.cause_ = cause;
  }
}

export class StageTimeoutError extends WorkflowError {
  constructor(stage: string, timeout_ms: number) {
    super(`Stage "${stage}" timed out after ${timeout_ms}ms`, "STAGE_TIMEOUT", true);
  }
}

export class WorkflowLockedError extends WorkflowError {
  constructor(key: string) {
    super(`Resource locked: ${key}`, "LOCKED", true);
  }
}

export class DuplicateExecutionError extends WorkflowError {
  execution_id: string;
  constructor(execution_id: string) {
    super(`Duplicate execution: ${execution_id}`, "DUPLICATE", false);
    this.execution_id = execution_id;
  }
}

export class WorkflowNotFoundError extends WorkflowError {
  constructor(id: string) {
    super(`Workflow not found: ${id}`, "NOT_FOUND", false);
  }
}

export class DeadLetterError extends WorkflowError {
  constructor(message: string) {
    super(message, "DEAD_LETTER", false);
  }
}
