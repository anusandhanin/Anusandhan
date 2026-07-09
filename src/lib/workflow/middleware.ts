import type { Middleware, WorkflowExecution } from "./types";

/** Built-in middlewares as reference implementations. */

export const loggingMiddleware: Middleware = {
  name: "logging",
  before: (exec) => {
    // eslint-disable-next-line no-console
    console.debug(`[workflow] start ${exec.workflow_id}@${exec.workflow_version} exec=${exec.execution_id}`);
  },
  after: (exec) => {
    // eslint-disable-next-line no-console
    console.debug(`[workflow] end ${exec.execution_id} status=${exec.status} duration=${exec.duration_ms ?? 0}ms`);
  },
};

export const auditMiddleware: Middleware = {
  name: "audit",
  after: (exec) => {
    exec.metadata.audited_at = new Date().toISOString();
  },
};

export async function runMiddleware(
  mws: Middleware[],
  phase: "before" | "after",
  exec: WorkflowExecution,
) {
  for (const mw of mws) {
    const fn = mw[phase];
    if (fn) {
      try {
        await fn(exec);
      } catch {
        /* middleware failures do not break execution */
      }
    }
  }
}
