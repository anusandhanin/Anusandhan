import type { WorkflowStore } from "./contracts";
import type { WorkflowExecution } from "./types";

class InMemoryWorkflowStore implements WorkflowStore {
  private byId = new Map<string, WorkflowExecution>();
  private byIdem = new Map<string, string>();

  async save(exec: WorkflowExecution) {
    this.byId.set(exec.execution_id, { ...exec });
    if (exec.idempotency_key) this.byIdem.set(exec.idempotency_key, exec.execution_id);
  }
  async get(id: string) {
    return this.byId.get(id);
  }
  async findByIdempotency(key: string) {
    const id = this.byIdem.get(key);
    return id ? this.byId.get(id) : undefined;
  }
  async list(filter?: { workflow_id?: string; status?: WorkflowExecution["status"] }) {
    return [...this.byId.values()].filter((e) => {
      if (filter?.workflow_id && e.workflow_id !== filter.workflow_id) return false;
      if (filter?.status && e.status !== filter.status) return false;
      return true;
    });
  }
}

export const workflowStore: WorkflowStore = new InMemoryWorkflowStore();
export { InMemoryWorkflowStore };
