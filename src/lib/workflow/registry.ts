import type { WorkflowRegistry } from "./contracts";
import type { WorkflowDefinition, Middleware } from "./types";

class InMemoryWorkflowRegistry implements WorkflowRegistry {
  private defs = new Map<string, WorkflowDefinition>();
  private mws: Middleware[] = [];

  register(def: WorkflowDefinition) {
    this.defs.set(this.key(def.id, def.version), def);
  }
  get(id: string, version?: string) {
    if (version) return this.defs.get(this.key(id, version));
    // return latest by lexical version if unspecified
    const matches = [...this.defs.values()].filter((d) => d.id === id);
    return matches.sort((a, b) => (a.version < b.version ? 1 : -1))[0];
  }
  list() {
    return [...this.defs.values()];
  }
  registerMiddleware(mw: Middleware) {
    this.mws.push(mw);
  }
  middleware() {
    return [...this.mws];
  }
  private key(id: string, version: string) {
    return `${id}@${version}`;
  }
}

export const workflowRegistry: WorkflowRegistry = new InMemoryWorkflowRegistry();
export { InMemoryWorkflowRegistry };
