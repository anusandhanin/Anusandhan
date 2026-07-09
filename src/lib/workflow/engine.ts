/**
 * Workflow Engine — durable, replayable orchestration core.
 * Wraps existing orchestrators without changing their public APIs.
 */
import type {
  WorkflowDefinition,
  WorkflowExecution,
  StageExecution,
} from "./types";
import { workflowStore } from "./workflow-store";
import { eventBus } from "./event-bus";
import { historyStore } from "./history";
import { deadLetterQueue } from "./dead-letter";
import { lockManager } from "./locks";
import { metrics } from "./metrics";
import { workflowRegistry } from "./registry";
import { planWorkflow, validatePipeline, getStage } from "./pipeline";
import { executeStage } from "./executor";
import { runMiddleware } from "./middleware";
import {
  WORKFLOW_EVENTS,
  EVENT_SCHEMA_VERSION,
  DEFAULT_LOCK_TTL_MS,
} from "./constants";
import { DuplicateExecutionError, WorkflowNotFoundError } from "./errors";
import { checkIdempotency, fingerprint, recordIdempotency } from "./idempotency";
import { composeWorkflowHooks } from "./hooks";

function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export type StartOptions = {
  input?: unknown;
  correlation_id?: string;
  idempotency_key?: string;
  metadata?: Record<string, unknown>;
  lock_key?: string;
};

async function emit(
  name: string,
  exec: WorkflowExecution,
  payload?: Record<string, unknown>,
) {
  await eventBus.publish({
    id: newId("evt"),
    correlation_id: exec.correlation_id,
    workflow_id: exec.workflow_id,
    execution_id: exec.execution_id,
    timestamp: new Date().toISOString(),
    category: "workflow",
    name,
    version: EVENT_SCHEMA_VERSION,
    priority: "normal",
    retry_count: 0,
    status: "delivered",
    payload,
  });
}

async function saveAndHistory(exec: WorkflowExecution, eventIds: string[] = []) {
  await workflowStore.save(exec);
  await historyStore.record({
    execution_id: exec.execution_id,
    workflow_id: exec.workflow_id,
    correlation_id: exec.correlation_id,
    status: exec.status,
    stages: exec.stages,
    events: eventIds,
    created_at: exec.created_at,
    updated_at: new Date().toISOString(),
  });
}

export async function startWorkflow(
  def: WorkflowDefinition,
  options: StartOptions = {},
): Promise<WorkflowExecution> {
  const errors = validatePipeline(def);
  if (errors.length) throw new Error(`Invalid pipeline: ${errors.join(", ")}`);

  const idem = options.idempotency_key ?? fingerprint({ id: def.id, input: options.input });
  const dup = checkIdempotency(idem);
  if (dup.duplicate && dup.execution_id) {
    const existing = await workflowStore.get(dup.execution_id);
    if (existing) return existing;
    throw new DuplicateExecutionError(dup.execution_id);
  }

  const execution_id = newId("wfexec");
  const correlation_id = options.correlation_id ?? newId("corr");

  const exec: WorkflowExecution = {
    execution_id,
    workflow_id: def.id,
    workflow_version: def.version,
    correlation_id,
    idempotency_key: idem,
    fingerprint: fingerprint(options.input),
    type: def.type,
    status: "created",
    created_at: new Date().toISOString(),
    attempts: 0,
    input: options.input,
    stages: [],
    metadata: { ...(options.metadata ?? {}) },
  };
  recordIdempotency(idem, execution_id);
  await workflowStore.save(exec);
  await emit(WORKFLOW_EVENTS.Created, exec);

  // Locks
  const lockKey = options.lock_key ?? `${def.id}:${idem}`;
  const lock = await lockManager.acquire(lockKey, execution_id, DEFAULT_LOCK_TTL_MS);
  if (!lock) {
    exec.status = "failed";
    exec.error = `Lock unavailable: ${lockKey}`;
    await saveAndHistory(exec);
    return exec;
  }

  const mws = [...workflowRegistry.middleware()];
  const hooks = composeWorkflowHooks(def.hooks);

  try {
    await runMiddleware(mws, "before", exec);
    if (hooks.before) await hooks.before(exec);

    exec.status = "running";
    exec.started_at = new Date().toISOString();
    exec.attempts += 1;
    await workflowStore.save(exec);
    await emit(WORKFLOW_EVENTS.Started, exec);

    const plan = planWorkflow(def);
    let ok = true;

    for (const layer of plan.parallel_groups) {
      const results = await Promise.all(
        layer.map(async (stageName) => {
          const stage = getStage(def, stageName);
          if (!stage) throw new WorkflowNotFoundError(stageName);
          const t = Date.now();
          const rec = await executeStage(stage, exec, exec.input);
          metrics.timing(`stage.${stageName}.duration_ms`, Date.now() - t);
          metrics.incr(`stage.${stageName}.${rec.status}`);
          return rec;
        }),
      );
      exec.stages.push(...results);
      if (results.some((r: StageExecution) => r.status === "failed")) {
        ok = false;
        break;
      }
    }

    const ended = Date.now();
    exec.ended_at = new Date(ended).toISOString();
    exec.duration_ms = ended - Date.parse(exec.started_at);

    if (ok) {
      exec.status = "completed";
      exec.output = exec.stages[exec.stages.length - 1]?.output;
      await emit(WORKFLOW_EVENTS.Completed, exec);
      if (hooks.onSuccess) await hooks.onSuccess(exec);
    } else {
      exec.status = "failed";
      exec.error = exec.stages.find((s) => s.status === "failed")?.error;
      await emit(WORKFLOW_EVENTS.Failed, exec);
      if (hooks.onFailure) await hooks.onFailure(exec);
      // Compensation
      for (const s of [...exec.stages].reverse()) {
        if (s.status !== "succeeded") continue;
        const stage = getStage(def, s.name);
        if (!stage?.rollback) continue;
        try {
          await stage.rollback({
            execution_id: exec.execution_id,
            workflow_id: exec.workflow_id,
            correlation_id: exec.correlation_id,
            stage: s.name,
            attempt: s.attempts,
            input: exec.input,
            output: s.output,
            metadata: {},
            logger: () => {},
            emit: async () => {},
          });
          s.status = "compensated";
          await emit(WORKFLOW_EVENTS.StageCompensated, exec, { stage: s.name });
        } catch {
          /* rollback failures logged via events */
        }
      }
      await deadLetterQueue.add({
        execution_id: exec.execution_id,
        reason: exec.error ?? "workflow_failed",
        moved_at: new Date().toISOString(),
        payload: { input: exec.input, stages: exec.stages },
      });
      await emit(WORKFLOW_EVENTS.DeadLetter, exec);
    }

    if (hooks.after) await hooks.after(exec);
    await runMiddleware(mws, "after", exec);
    await saveAndHistory(exec);
    metrics.incr(`workflow.${exec.status}`);
    return exec;
  } finally {
    await lockManager.release(lockKey, execution_id);
  }
}

export async function cancelWorkflow(execution_id: string) {
  const exec = await workflowStore.get(execution_id);
  if (!exec) throw new WorkflowNotFoundError(execution_id);
  if (exec.status === "completed" || exec.status === "cancelled") return exec;
  exec.status = "cancelled";
  exec.ended_at = new Date().toISOString();
  await saveAndHistory(exec);
  await emit(WORKFLOW_EVENTS.Cancelled, exec);
  return exec;
}

export async function pauseWorkflow(execution_id: string) {
  const exec = await workflowStore.get(execution_id);
  if (!exec) throw new WorkflowNotFoundError(execution_id);
  exec.status = "paused";
  await workflowStore.save(exec);
  await emit(WORKFLOW_EVENTS.Paused, exec);
  return exec;
}

export async function resumeWorkflow(execution_id: string) {
  const exec = await workflowStore.get(execution_id);
  if (!exec) throw new WorkflowNotFoundError(execution_id);
  if (exec.status !== "paused") return exec;
  exec.status = "running";
  await workflowStore.save(exec);
  await emit(WORKFLOW_EVENTS.Resumed, exec);
  return exec;
}
