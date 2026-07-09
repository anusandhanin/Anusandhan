import { workflowRegistry } from "./registry";
import { startWorkflow, type StartOptions } from "./engine";
import { WorkflowNotFoundError } from "./errors";

/** Route an incoming request to the right registered workflow. */
export async function dispatch(workflow_id: string, options: StartOptions = {}, version?: string) {
  const def = workflowRegistry.get(workflow_id, version);
  if (!def) throw new WorkflowNotFoundError(workflow_id);
  return startWorkflow(def, options);
}
