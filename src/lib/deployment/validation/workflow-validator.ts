import type { Probe } from "../types";
import { runProbes } from "./runner";

export interface WorkflowStatus {
  schedulingOk: boolean;
  routingOk: boolean;
  retriesOk: boolean;
  compensationOk: boolean;
  timeoutsOk: boolean;
  queueProcessing: boolean;
  dlqDepth: number;
  idempotencyOk: boolean;
}

export function workflowProbes(s: WorkflowStatus): Probe[] {
  const mk = (id: string, name: string, ok: boolean): Probe => ({
    id, name, run: () => ({ id, name, status: ok ? "pass" : "fail", durationMs: 0 }),
  });
  return [
    mk("wf.sched", "Scheduling", s.schedulingOk),
    mk("wf.route", "Routing", s.routingOk),
    mk("wf.retry", "Retries", s.retriesOk),
    mk("wf.comp", "Compensation", s.compensationOk),
    mk("wf.timeouts", "Timeouts", s.timeoutsOk),
    mk("wf.queue", "Queue processing", s.queueProcessing),
    { id: "wf.dlq", name: "DLQ depth", run: () => ({ id: "wf.dlq", name: "DLQ depth", status: s.dlqDepth === 0 ? "pass" : "warn", durationMs: 0 }) },
    mk("wf.idem", "Idempotency", s.idempotencyOk),
  ];
}
export const validateWorkflows = (s: WorkflowStatus) => runProbes("workflows", workflowProbes(s));
