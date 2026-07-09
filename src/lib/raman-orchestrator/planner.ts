import {
  type OrchestratorEvent,
  type OrchestratorPlan,
  type OrchestratorTask,
  RAMAN_ORCHESTRATOR_SCHEMA_VERSION,
  validateOrchestratorPlan,
} from "@/lib/schema/raman-orchestrator";
import { workerRegistry } from "./registry";

function id(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
}

/**
 * Blueprint of pre-defined workflows keyed by trigger event.
 * Additive: unknown events fall back to a generic single-worker plan.
 */
const WORKFLOW_BLUEPRINTS: Partial<Record<string, { name: string; steps: Array<Omit<OrchestratorTask, "id">> }>> = {
  "student.uploaded_pdf": {
    name: "Syllabus Ingestion Pipeline",
    steps: [
      { worker: "document-reader", action: "ocr", depends_on: [], priority: "high", timeout_ms: 120000, required_models: ["vision"], required_permissions: [], required_data: ["pdf"] },
      { worker: "document-reader", action: "structure_extract", depends_on: ["t0"], priority: "high", timeout_ms: 60000, required_models: ["long_context"], required_permissions: [], required_data: [] },
      { worker: "syllabus-builder", action: "build_topic_tree", depends_on: ["t1"], priority: "high", timeout_ms: 60000, required_models: ["reasoning"], required_permissions: [], required_data: [] },
      { worker: "exam-architect", action: "update_knowledge_graph", depends_on: ["t2"], priority: "normal", timeout_ms: 60000, required_models: [], required_permissions: [], required_data: [] },
      { worker: "content-generator", action: "generate_flashcards", depends_on: ["t3"], priority: "normal", timeout_ms: 90000, required_models: ["balanced"], required_permissions: [], required_data: [] },
      { worker: "content-generator", action: "generate_mindmap", depends_on: ["t3"], priority: "normal", timeout_ms: 90000, required_models: ["balanced"], required_permissions: [], required_data: [] },
      { worker: "content-generator", action: "generate_revision_sheet", depends_on: ["t3"], priority: "normal", timeout_ms: 90000, required_models: ["low_cost"], required_permissions: [], required_data: [] },
      { worker: "mock-architect", action: "seed_mocks", depends_on: ["t3"], priority: "low", timeout_ms: 120000, required_models: ["reasoning"], required_permissions: [], required_data: [] },
      { worker: "analytics-readiness", action: "initialize", depends_on: ["t3"], priority: "normal", timeout_ms: 30000, required_models: [], required_permissions: [], required_data: [] },
      { worker: "daily-mission", action: "generate", depends_on: ["t8"], priority: "normal", timeout_ms: 30000, required_models: [], required_permissions: [], required_data: [] },
      { worker: "notification-watcher", action: "schedule", depends_on: ["t9"], priority: "low", timeout_ms: 15000, required_models: [], required_permissions: [], required_data: [] },
      { worker: "workforce-dashboard", action: "update", depends_on: ["t10"], priority: "low", timeout_ms: 10000, required_models: [], required_permissions: [], required_data: [] },
    ],
  },
  "student.finished_mock": {
    name: "Post-Mock Readiness Refresh",
    steps: [
      { worker: "analytics-readiness", action: "recompute", depends_on: [], priority: "high", timeout_ms: 30000, required_models: [], required_permissions: [], required_data: ["mock_attempt"] },
      { worker: "content-generator", action: "generate_weak_topic_revision", depends_on: ["t0"], priority: "normal", timeout_ms: 60000, required_models: ["balanced"], required_permissions: [], required_data: [] },
      { worker: "daily-mission", action: "regenerate", depends_on: ["t0"], priority: "normal", timeout_ms: 30000, required_models: [], required_permissions: [], required_data: [] },
      { worker: "workforce-dashboard", action: "update", depends_on: ["t2"], priority: "low", timeout_ms: 10000, required_models: [], required_permissions: [], required_data: [] },
    ],
  },
  "student.logged_in": {
    name: "Session Bootstrap",
    steps: [
      { worker: "daily-mission", action: "ensure_today", depends_on: [], priority: "high", timeout_ms: 15000, required_models: [], required_permissions: [], required_data: [] },
      { worker: "analytics-readiness", action: "snapshot", depends_on: [], priority: "normal", timeout_ms: 15000, required_models: [], required_permissions: [], required_data: [] },
    ],
  },
};

function derivePlanStructure(steps: OrchestratorTask[]) {
  const dependencies = steps.flatMap((s) => s.depends_on.map((d) => ({ from: d, to: s.id })));
  const byLevel = new Map<number, string[]>();
  const level = new Map<string, number>();
  for (const s of steps) {
    const lvl = s.depends_on.length === 0 ? 0 : Math.max(...s.depends_on.map((d) => (level.get(d) ?? 0))) + 1;
    level.set(s.id, lvl);
    if (!byLevel.has(lvl)) byLevel.set(lvl, []);
    byLevel.get(lvl)!.push(s.id);
  }
  const parallel_steps = Array.from(byLevel.entries())
    .sort(([a], [b]) => a - b)
    .map(([, ids]) => ids)
    .filter((g) => g.length > 1);
  return { dependencies, parallel_steps };
}

export function planForEvent(event: OrchestratorEvent): OrchestratorPlan {
  const blueprint = WORKFLOW_BLUEPRINTS[event.type];
  const workflowId = id("wf");
  const executionId = id("exec");
  const correlationId = event.correlation_id ?? id("cor");

  let taskList: OrchestratorTask[];
  let workflowName: string;

  if (blueprint) {
    workflowName = blueprint.name;
    taskList = blueprint.steps.map((s, i) => ({
      ...s,
      id: `t${i}`,
      depends_on: s.depends_on,
      retry_policy: s.retry_policy ?? {
        max_attempts: 3,
        backoff: "exponential",
        initial_delay_ms: 500,
        switch_provider_on_fail: true,
      },
    }));
  } else {
    // Fallback: route to any worker that declares this event
    const candidates = workerRegistry.findByEvent(event.type);
    workflowName = `Generic Workflow (${event.type})`;
    taskList = candidates.length
      ? candidates.map((w, i) => ({
          id: `t${i}`,
          worker: w.worker_id,
          action: "handle_event",
          depends_on: [],
          priority: "normal" as const,
          timeout_ms: 30000,
          required_models: [],
          required_permissions: [],
          required_data: [],
          retry_policy: { max_attempts: 2, backoff: "exponential" as const, initial_delay_ms: 500, switch_provider_on_fail: true },
        }))
      : [];
  }

  const { dependencies, parallel_steps } = derivePlanStructure(taskList);
  const selectedWorkers = Array.from(new Set(taskList.map((t) => t.worker)));

  const plan = {
    workflow: {
      id: workflowId,
      name: workflowName,
      type: parallel_steps.length ? "parallel" : "sequential",
      trigger_event: event.type,
      version: "1.0",
    },
    execution_plan: taskList,
    dependencies,
    parallel_steps,
    estimated_cost: taskList.length * 0.002,
    estimated_duration: taskList.reduce((a, t) => a + (t.estimated_duration_ms ?? 5000), 0),
    selected_workers: selectedWorkers,
    selected_models: Array.from(new Set(taskList.flatMap((t) => t.required_models))),
    selected_provider: "auto",
    events: ["workflow.started", "workflow.finished"],
    quality_checks: [
      { name: "schema", required: true },
      { name: "hallucination", required: true },
      { name: "duplicate_detection", required: true },
    ],
    fallback_plan: { strategy: "switch_provider", notes: "Automatically fail over on provider errors" },
    retry_strategy: { max_attempts: 3, backoff: "exponential", initial_delay_ms: 500, switch_provider_on_fail: true },
    alerts: [],
    recommendations: taskList.length ? [] : [{ action: "register_worker", reason: `No worker registered for event ${event.type}`, priority: "high" }],
    status: "planned",
    metadata: {
      schema_version: RAMAN_ORCHESTRATOR_SCHEMA_VERSION,
      generated_at: new Date().toISOString(),
      correlation_id: correlationId,
      workflow_id: workflowId,
      execution_id: executionId,
    },
  };

  return validateOrchestratorPlan(plan);
}
