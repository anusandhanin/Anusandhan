export function createMockWorkflowEngine() {
  const executions = new Map<string, { status: string; steps: string[] }>();
  let n = 0;
  return {
    async start(def: { name: string }) {
      const id = `exec_${++n}`;
      executions.set(id, { status: "running", steps: [def.name] });
      return { id, status: "running" as const };
    },
    async resume(id: string) {
      const exec = executions.get(id);
      if (!exec) throw new Error("unknown execution");
      exec.status = "completed";
      return { id, status: exec.status };
    },
    async cancel(id: string) {
      const exec = executions.get(id);
      if (exec) exec.status = "cancelled";
    },
    snapshot() {
      return Object.fromEntries(executions);
    },
  };
}
