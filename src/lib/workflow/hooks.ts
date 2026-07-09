import type { WorkflowHooks, StageHooks } from "./types";

/** Utility to compose multiple hook maps into one. */
export function composeWorkflowHooks(...hooks: (WorkflowHooks | undefined)[]): WorkflowHooks {
  const active = hooks.filter(Boolean) as WorkflowHooks[];
  const call =
    <K extends keyof WorkflowHooks>(k: K) =>
    async (arg: Parameters<NonNullable<WorkflowHooks[K]>>[0]) => {
      for (const h of active) {
        const fn = h[k] as ((a: unknown) => unknown) | undefined;
        if (fn) await fn(arg);
      }
    };
  return {
    before: call("before"),
    after: call("after"),
    onSuccess: call("onSuccess"),
    onFailure: call("onFailure"),
    onRetry: call("onRetry") as WorkflowHooks["onRetry"],
    onCancel: call("onCancel"),
  };
}

export function composeStageHooks<TIn, TOut>(
  ...hooks: (StageHooks<TIn, TOut> | undefined)[]
): StageHooks<TIn, TOut> {
  const active = hooks.filter(Boolean) as StageHooks<TIn, TOut>[];
  const call =
    <K extends keyof StageHooks<TIn, TOut>>(k: K) =>
    async (arg: Parameters<NonNullable<StageHooks<TIn, TOut>[K]>>[0]) => {
      for (const h of active) {
        const fn = h[k] as ((a: unknown) => unknown) | undefined;
        if (fn) await fn(arg);
      }
    };
  return {
    before: call("before"),
    after: call("after"),
    onSuccess: call("onSuccess"),
    onFailure: call("onFailure") as StageHooks<TIn, TOut>["onFailure"],
    onRetry: call("onRetry") as StageHooks<TIn, TOut>["onRetry"],
    onCancel: call("onCancel"),
  };
}
