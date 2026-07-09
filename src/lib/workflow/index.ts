/**
 * Raman Workflow & Event Infrastructure — public entrypoint.
 * Fully additive. Existing orchestrators can opt in by wrapping their
 * logic in a WorkflowDefinition and calling `startWorkflow` / `dispatch`.
 */
export * from "./types";
export * from "./contracts";
export * from "./constants";
export * from "./errors";

export { eventBus, InMemoryEventBus } from "./event-bus";
export { eventStore, InMemoryEventStore } from "./event-store";
export { workflowStore, InMemoryWorkflowStore } from "./workflow-store";
export { historyStore, InMemoryHistoryStore } from "./history";
export { deadLetterQueue, InMemoryDeadLetterQueue } from "./dead-letter";
export { scheduler, InMemoryScheduler } from "./scheduler";
export { lockManager, InMemoryLockManager } from "./locks";
export { workflowRegistry, InMemoryWorkflowRegistry } from "./registry";
export { metrics, InMemoryMetrics } from "./metrics";
export { planWorkflow, validatePipeline, getStage } from "./pipeline";
export { executeStage } from "./executor";
export { DEFAULT_RETRY_POLICY, decideRetry } from "./retry";
export { checkIdempotency, recordIdempotency, fingerprint } from "./idempotency";
export { composeWorkflowHooks, composeStageHooks } from "./hooks";
export { loggingMiddleware, auditMiddleware, runMiddleware } from "./middleware";
export {
  startWorkflow,
  cancelWorkflow,
  pauseWorkflow,
  resumeWorkflow,
} from "./engine";
export { dispatch } from "./dispatcher";
export {
  replayEvent,
  replayWorkflow,
  replayByCorrelation,
  replayByDate,
  replayFailed,
  replayDeadLetter,
  replayPipeline,
  selectEvents,
} from "./replay";
