import type {
  StageDefinition,
  StageExecution,
  StageExecutionContext,
  WorkflowExecution,
} from "./types";
import { DEFAULT_STAGE_TIMEOUT_MS } from "./constants";
import { StageTimeoutError } from "./errors";
import { DEFAULT_RETRY_POLICY, decideRetry } from "./retry";
import { eventBus } from "./event-bus";
import { WORKFLOW_EVENTS, EVENT_SCHEMA_VERSION } from "./constants";

function withTimeout<T>(p: Promise<T> | T, ms: number, stage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let done = false;
    const timer = setTimeout(() => {
      if (!done) reject(new StageTimeoutError(stage, ms));
    }, ms);
    Promise.resolve(p)
      .then((v) => {
        done = true;
        clearTimeout(timer);
        resolve(v);
      })
      .catch((e) => {
        done = true;
        clearTimeout(timer);
        reject(e);
      });
  });
}

export async function executeStage(
  stage: StageDefinition,
  exec: WorkflowExecution,
  input: unknown,
): Promise<StageExecution> {
  const policy = stage.retry_policy ?? DEFAULT_RETRY_POLICY;
  const timeout = stage.timeout_ms ?? DEFAULT_STAGE_TIMEOUT_MS;
  let attempt = 0;
  const started = Date.now();
  const record: StageExecution = {
    name: stage.name,
    version: stage.version,
    status: "running",
    attempts: 0,
    started_at: new Date(started).toISOString(),
  };

  while (true) {
    attempt++;
    record.attempts = attempt;
    const ctx: StageExecutionContext = {
      execution_id: exec.execution_id,
      workflow_id: exec.workflow_id,
      correlation_id: exec.correlation_id,
      stage: stage.name,
      attempt,
      input,
      metadata: {},
      logger: () => {},
      emit: async (evt) =>
        eventBus.publish({
          id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          timestamp: new Date().toISOString(),
          status: "delivered",
          ...evt,
        }),
    };

    try {
      if (stage.hooks?.before) await stage.hooks.before(ctx);
      await ctx.emit({
        correlation_id: exec.correlation_id,
        workflow_id: exec.workflow_id,
        execution_id: exec.execution_id,
        category: "workflow",
        name: WORKFLOW_EVENTS.StageStarted,
        version: EVENT_SCHEMA_VERSION,
        priority: "normal",
        retry_count: attempt - 1,
        payload: { stage: stage.name, attempt },
      });

      const output = await withTimeout(stage.run(ctx), timeout, stage.name);
      const ended = Date.now();
      record.status = "succeeded";
      record.output = output;
      record.ended_at = new Date(ended).toISOString();
      record.duration_ms = ended - started;

      if (stage.hooks?.after) await stage.hooks.after({ ...ctx, output });
      if (stage.hooks?.onSuccess) await stage.hooks.onSuccess({ ...ctx, output });

      await ctx.emit({
        correlation_id: exec.correlation_id,
        workflow_id: exec.workflow_id,
        execution_id: exec.execution_id,
        category: "workflow",
        name: WORKFLOW_EVENTS.StageCompleted,
        version: EVENT_SCHEMA_VERSION,
        priority: "normal",
        retry_count: attempt - 1,
        payload: { stage: stage.name, duration_ms: record.duration_ms },
      });
      return record;
    } catch (error) {
      if (stage.hooks?.onFailure) await stage.hooks.onFailure({ ...ctx, error });
      const decision = decideRetry(attempt, error, policy);
      if (decision.retry) {
        if (stage.hooks?.onRetry) await stage.hooks.onRetry({ ...ctx, attempt: decision.attempt });
        await ctx.emit({
          correlation_id: exec.correlation_id,
          workflow_id: exec.workflow_id,
          execution_id: exec.execution_id,
          category: "workflow",
          name: WORKFLOW_EVENTS.StageRetried,
          version: EVENT_SCHEMA_VERSION,
          priority: "normal",
          retry_count: attempt,
          payload: { stage: stage.name, delay_ms: decision.delay_ms },
        });
        if (decision.delay_ms > 0) await new Promise((r) => setTimeout(r, decision.delay_ms));
        continue;
      }
      const ended = Date.now();
      record.status = "failed";
      record.error = error instanceof Error ? error.message : String(error);
      record.ended_at = new Date(ended).toISOString();
      record.duration_ms = ended - started;
      await ctx.emit({
        correlation_id: exec.correlation_id,
        workflow_id: exec.workflow_id,
        execution_id: exec.execution_id,
        category: "workflow",
        name: WORKFLOW_EVENTS.StageFailed,
        version: EVENT_SCHEMA_VERSION,
        priority: "high",
        retry_count: attempt - 1,
        payload: { stage: stage.name, error: record.error, reason: decision.reason },
      });
      return record;
    }
  }
}
