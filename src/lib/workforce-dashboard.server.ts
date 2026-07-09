// AI Workforce Dashboard — Raman's internal Chief AI Ops agent.
//
// This is NOT student-facing. It composes health snapshots of every
// supervised AI agent, live queues, cost telemetry, alerts, and executive
// summary into the frozen WorkforceDashboard contract. Pure derivation —
// no writes, no LLM calls. Live telemetry can be injected; when absent,
// deterministic zeroed baselines are returned so the UI never blanks.

import {
  WORKFORCE_DASHBOARD_VERSION,
  WORKFORCE_SCHEMA_VERSION,
  WorkforceDashboardSchema,
  type AgentHealth,
  type Alert,
  type CostSnapshot,
  type QueueStat,
  type SystemHealth,
  type WorkforceDashboard,
  type WorkforceRecommendation,
} from "@/lib/schema/workforce-dashboard";

export type AgentTelemetry = Partial<Omit<AgentHealth, "id" | "name">>;

export type WorkforceInputs = {
  agents?: Record<string, AgentTelemetry>;
  queues?: Partial<Record<string, Partial<QueueStat>>>;
  cost?: Partial<CostSnapshot>;
  system?: Partial<SystemHealth>;
  extra_alerts?: Alert[];
};

const SUPERVISED_AGENTS: { id: string; name: string; version: string }[] = [
  { id: "document_reader", name: "Document Reader Agent", version: "1.0.0" },
  { id: "exam_architect", name: "Exam Architect Agent", version: "1.0.0" },
  { id: "syllabus_builder", name: "Syllabus Builder Agent", version: "2.0.0" },
  { id: "pyq_intelligence", name: "PYQ Intelligence Agent", version: "1.0.0" },
  { id: "mock_architect", name: "Mock Architect Agent", version: "2.0.0" },
  { id: "notification_watcher", name: "Notification Watcher Agent", version: "1.0.0" },
  { id: "daily_challenge", name: "Daily Challenge Agent", version: "2.0.0" },
  { id: "analytics_readiness", name: "Analytics & Readiness Agent", version: "1.0.0" },
  { id: "content_generator", name: "Content Generator Agent", version: "1.0.0" },
];

const DEFAULT_QUEUES = [
  "pdf", "ocr", "exam", "mock", "content", "challenge", "notification", "analytics",
];

function agentFrom(
  def: { id: string; name: string; version: string },
  t: AgentTelemetry | undefined,
): AgentHealth {
  const success = t?.success_rate_pct ?? 100;
  const errors = t?.error_rate_pct ?? Math.max(0, 100 - success);
  const status: AgentHealth["status"] =
    t?.status ??
    (errors > 20 ? "warning" : (t?.queue_length ?? 0) > 50 ? "busy" : "healthy");
  return {
    id: def.id,
    name: def.name,
    version: t?.version ?? def.version,
    status,
    avg_response_ms: t?.avg_response_ms ?? 0,
    jobs_completed_today: t?.jobs_completed_today ?? 0,
    jobs_failed_today: t?.jobs_failed_today ?? 0,
    last_execution_at: t?.last_execution_at ?? null,
    queue_length: t?.queue_length ?? 0,
    success_rate_pct: Math.round(success),
    error_rate_pct: Math.round(errors),
    notes: t?.notes ?? [],
  };
}

function queueFrom(name: string, partial?: Partial<QueueStat>): QueueStat {
  return {
    name,
    pending: partial?.pending ?? 0,
    running: partial?.running ?? 0,
    completed_today: partial?.completed_today ?? 0,
    failed_today: partial?.failed_today ?? 0,
    avg_wait_sec: partial?.avg_wait_sec ?? 0,
    max_wait_sec: partial?.max_wait_sec ?? 0,
  };
}

function costFrom(partial?: Partial<CostSnapshot>): CostSnapshot {
  const daily =
    partial?.daily_total_usd ??
    (partial?.openai_usd ?? 0) +
      (partial?.gemini_usd ?? 0) +
      (partial?.embeddings_usd ?? 0) +
      (partial?.ocr_usd ?? 0) +
      (partial?.storage_usd ?? 0) +
      (partial?.bandwidth_usd ?? 0);
  return {
    openai_usd: partial?.openai_usd ?? 0,
    gemini_usd: partial?.gemini_usd ?? 0,
    embeddings_usd: partial?.embeddings_usd ?? 0,
    ocr_usd: partial?.ocr_usd ?? 0,
    storage_usd: partial?.storage_usd ?? 0,
    bandwidth_usd: partial?.bandwidth_usd ?? 0,
    daily_total_usd: Number(daily.toFixed(2)),
    monthly_projection_usd: Number((daily * 30).toFixed(2)),
    cost_per_student_usd: partial?.cost_per_student_usd ?? 0,
    cost_per_mock_usd: partial?.cost_per_mock_usd ?? 0,
    cost_per_pdf_usd: partial?.cost_per_pdf_usd ?? 0,
  };
}

export function generateWorkforceDashboard(inputs: WorkforceInputs = {}): WorkforceDashboard {
  const agents = SUPERVISED_AGENTS.map((d) => agentFrom(d, inputs.agents?.[d.id]));
  const running = agents.filter((a) => a.status === "busy").length;
  const failed = agents.filter((a) => a.status === "offline" || a.error_rate_pct > 20).length;
  const idle = agents.length - running - failed;
  const queueLength = agents.reduce((s, a) => s + a.queue_length, 0);
  const avgResponse = Math.round(
    agents.reduce((s, a) => s + a.avg_response_ms, 0) / Math.max(1, agents.length),
  );
  const overallHealth = Math.max(
    0,
    100 - failed * 15 - Math.max(0, queueLength - 100) / 5,
  );

  const system: SystemHealth = {
    overall_health_pct: Math.round(inputs.system?.overall_health_pct ?? overallHealth),
    running,
    idle,
    failed,
    queue_length: queueLength,
    avg_response_ms: inputs.system?.avg_response_ms ?? avgResponse,
    avg_ai_latency_ms: inputs.system?.avg_ai_latency_ms ?? avgResponse,
    current_provider: inputs.system?.current_provider ?? "lovable-ai-gateway",
    model_versions:
      inputs.system?.model_versions ?? {
        chat: "google/gemini-3-flash-preview",
        pro: "google/gemini-2.5-pro",
      },
    token_consumption_today: inputs.system?.token_consumption_today ?? 0,
    ai_requests_today: inputs.system?.ai_requests_today ?? 0,
    active_students_today: inputs.system?.active_students_today ?? 0,
    generation_success_rate_pct: inputs.system?.generation_success_rate_pct ??
      Math.round(agents.reduce((s, a) => s + a.success_rate_pct, 0) / agents.length),
    failed_jobs_today: inputs.system?.failed_jobs_today ??
      agents.reduce((s, a) => s + a.jobs_failed_today, 0),
    retry_count_today: inputs.system?.retry_count_today ?? 0,
  };

  const queues = DEFAULT_QUEUES.map((n) => queueFrom(n, inputs.queues?.[n]));

  const alerts: Alert[] = [...(inputs.extra_alerts ?? [])];
  for (const a of agents) {
    if (a.status === "offline")
      alerts.push({ id: `offline_${a.id}`, severity: "critical", message: `${a.name} offline`, agent_id: a.id });
    else if (a.error_rate_pct > 20)
      alerts.push({ id: `errors_${a.id}`, severity: "warning", message: `${a.name} error rate ${a.error_rate_pct}%`, agent_id: a.id });
    else if (a.queue_length > 100)
      alerts.push({ id: `queue_${a.id}`, severity: "warning", message: `${a.name} queue depth ${a.queue_length}`, agent_id: a.id });
  }

  const cost = costFrom(inputs.cost);

  const recommendations: WorkforceRecommendation[] = agents
    .filter((a) => a.error_rate_pct > 10 || a.queue_length > 50)
    .slice(0, 3)
    .map((a, i) => ({
      id: `rec_${a.id}`,
      title: a.queue_length > 50 ? `Drain ${a.name} queue` : `Investigate ${a.name} error spike`,
      impact: (i === 0 ? "high" : "medium") as "high" | "medium",
      reason:
        a.queue_length > 50
          ? `${a.queue_length} pending jobs, avg response ${a.avg_response_ms}ms.`
          : `Error rate at ${a.error_rate_pct}% today.`,
    }));
  if (recommendations.length === 0) {
    recommendations.push({
      id: "rec_baseline",
      title: "Generate mocks for high-demand exams",
      impact: "medium",
      reason: "All agents healthy — invest capacity in fresh content.",
    });
  }

  const mvp =
    agents.slice().sort((a, b) => b.jobs_completed_today - a.jobs_completed_today)[0] ?? agents[0];
  const bottleneck =
    agents.slice().sort((a, b) => b.queue_length - a.queue_length)[0] ?? agents[0];
  const failureSrc =
    agents.slice().sort((a, b) => b.jobs_failed_today - a.jobs_failed_today)[0] ?? agents[0];

  const executive_summary = {
    overall_health_pct: system.overall_health_pct,
    biggest_bottleneck: `${bottleneck.name} (queue ${bottleneck.queue_length})`,
    mvp_agent_id: mvp.id,
    highest_failure_source: `${failureSrc.name} (${failureSrc.jobs_failed_today} failed)`,
    achievements_today: [
      `${system.ai_requests_today} AI requests served`,
      `${system.active_students_today} active students`,
      `${system.generation_success_rate_pct}% generation success rate`,
    ],
    urgent_actions: alerts
      .filter((a) => a.severity === "critical")
      .slice(0, 3)
      .map((a) => a.message),
    tomorrow_tasks: recommendations.map((r) => r.title).slice(0, 3),
  };

  const dashboard: WorkforceDashboard = {
    system_health: system,
    agents,
    queues,
    alerts,
    cost,
    recommendations,
    executive_summary,
    supported_admin_actions: [
      "restart_agent", "pause_agent", "resume_agent", "force_sync",
      "reprocess_data", "rebuild_syllabus", "regenerate_mocks",
      "refresh_pyq", "clear_queue", "retry_failed", "switch_provider",
      "switch_model", "view_logs",
    ],
    meta: {
      schema_version: WORKFORCE_SCHEMA_VERSION,
      generated_at: new Date().toISOString(),
      dashboard_version: WORKFORCE_DASHBOARD_VERSION,
      confidence: Object.keys(inputs.agents ?? {}).length ? 0.9 : 0.3,
      data_window: "today",
    },
  };

  WorkforceDashboardSchema.parse(dashboard);
  return dashboard;
}
