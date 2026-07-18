/**
 * Workflow Runtime — chained capability journeys.
 *
 *   Read PDF → Notes → Mind Map → Flashcards → Quiz → Revision Plan
 *              → Quest XP → Mastery Update → Analytics Update
 *
 * A workflow is a declarative list of capability steps. `runWorkflow`
 * launches each step through the runtime, waiting for capabilities to
 * yield artifacts before advancing. Pages just render session state;
 * the workflow owns the experience.
 */

import type {
  LaunchContext,
  LearningSession,
  LearningWorkflow,
  UserId,
  WorkflowId,
} from "./types";
import { runtime } from "./runtime";
import { sessions } from "./session";
import { emit } from "./telemetry";

const WORKFLOWS = new Map<WorkflowId, LearningWorkflow>();

export function registerWorkflow(wf: LearningWorkflow): void {
  WORKFLOWS.set(wf.id, wf);
}

export function getWorkflow(id: WorkflowId): LearningWorkflow | undefined {
  return WORKFLOWS.get(id);
}

export interface WorkflowRun {
  workflowId: WorkflowId;
  userId: UserId;
  currentStep: number;
  sessions: LearningSession[];
  status: "active" | "completed" | "cancelled";
}

const RUNS = new Map<string, WorkflowRun>();

function runId(userId: UserId, workflowId: WorkflowId): string {
  return `${userId}::${workflowId}`;
}

export async function startWorkflow(
  workflowId: WorkflowId,
  userId: UserId,
  seedContext: LaunchContext = {},
): Promise<WorkflowRun | undefined> {
  const wf = WORKFLOWS.get(workflowId);
  if (!wf || wf.steps.length === 0) return;
  const key = runId(userId, workflowId);
  const run: WorkflowRun = { workflowId, userId, currentStep: 0, sessions: [], status: "active" };
  RUNS.set(key, run);
  emit({ name: "workflow.started", userId, workflowId, at: new Date().toISOString() });
  await launchStep(run, wf, seedContext);
  return run;
}

async function launchStep(run: WorkflowRun, wf: LearningWorkflow, ctx: LaunchContext) {
  const step = wf.steps[run.currentStep];
  if (!step) return;
  const result = await runtime.launch(
    { capability: step.capabilityId, context: { ...ctx, ...step.context } },
    run.userId,
  );
  if (result.sessionId) {
    const s = sessions.get(result.sessionId);
    if (s) run.sessions.push(s);
  }
}

export async function advanceWorkflow(
  workflowId: WorkflowId,
  userId: UserId,
): Promise<WorkflowRun | undefined> {
  const key = runId(userId, workflowId);
  const run = RUNS.get(key);
  const wf = WORKFLOWS.get(workflowId);
  if (!run || !wf) return;
  run.currentStep += 1;
  emit({
    name: "workflow.step-advanced",
    userId,
    workflowId,
    at: new Date().toISOString(),
    payload: { step: run.currentStep },
  });
  if (run.currentStep >= wf.steps.length) {
    run.status = "completed";
    emit({ name: "workflow.completed", userId, workflowId, at: new Date().toISOString() });
    return run;
  }
  const last = run.sessions.at(-1);
  await launchStep(run, wf, last?.context ?? {});
  return run;
}

export function getWorkflowRun(workflowId: WorkflowId, userId: UserId): WorkflowRun | undefined {
  return RUNS.get(runId(userId, workflowId));
}

export function __resetWorkflows(): void {
  WORKFLOWS.clear();
  RUNS.clear();
}
