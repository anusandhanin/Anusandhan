// AI Workforce Dashboard schema — v1.0 frozen contract for the admin
// Operations surface. Consumers: Admin AI Health page, Ops widgets,
// Mobile ops app, future public status page.

import { z } from "zod";

export const AgentStatusSchema = z.enum(["healthy", "warning", "offline", "busy"]);
export const ImpactSchema = z.enum(["low", "medium", "high"]);

export const AgentHealthSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: AgentStatusSchema,
  version: z.string(),
  avg_response_ms: z.number(),
  jobs_completed_today: z.number(),
  jobs_failed_today: z.number(),
  last_execution_at: z.string().nullable(),
  queue_length: z.number(),
  success_rate_pct: z.number(),
  error_rate_pct: z.number(),
  notes: z.array(z.string()),
});

export const QueueStatSchema = z.object({
  name: z.string(),
  pending: z.number(),
  running: z.number(),
  completed_today: z.number(),
  failed_today: z.number(),
  avg_wait_sec: z.number(),
  max_wait_sec: z.number(),
});

export const AlertSchema = z.object({
  id: z.string(),
  severity: z.enum(["info", "warning", "critical"]),
  message: z.string(),
  agent_id: z.string().nullable(),
});

export const CostSnapshotSchema = z.object({
  openai_usd: z.number(),
  gemini_usd: z.number(),
  embeddings_usd: z.number(),
  ocr_usd: z.number(),
  storage_usd: z.number(),
  bandwidth_usd: z.number(),
  daily_total_usd: z.number(),
  monthly_projection_usd: z.number(),
  cost_per_student_usd: z.number(),
  cost_per_mock_usd: z.number(),
  cost_per_pdf_usd: z.number(),
});

export const RecommendationSchema = z.object({
  id: z.string(),
  title: z.string(),
  impact: ImpactSchema,
  reason: z.string(),
});

export const ExecutiveSummarySchema = z.object({
  overall_health_pct: z.number(),
  biggest_bottleneck: z.string(),
  mvp_agent_id: z.string(),
  highest_failure_source: z.string(),
  achievements_today: z.array(z.string()),
  urgent_actions: z.array(z.string()),
  tomorrow_tasks: z.array(z.string()),
});

export const SystemHealthSchema = z.object({
  overall_health_pct: z.number(),
  running: z.number(),
  idle: z.number(),
  failed: z.number(),
  queue_length: z.number(),
  avg_response_ms: z.number(),
  avg_ai_latency_ms: z.number(),
  current_provider: z.string(),
  model_versions: z.record(z.string(), z.string()),
  token_consumption_today: z.number(),
  ai_requests_today: z.number(),
  active_students_today: z.number(),
  generation_success_rate_pct: z.number(),
  failed_jobs_today: z.number(),
  retry_count_today: z.number(),
});

export const AdminActionSchema = z.enum([
  "restart_agent", "pause_agent", "resume_agent", "force_sync",
  "reprocess_data", "rebuild_syllabus", "regenerate_mocks",
  "refresh_pyq", "clear_queue", "retry_failed", "switch_provider",
  "switch_model", "view_logs",
]);

export const WorkforceDashboardMetaSchema = z.object({
  schema_version: z.literal("1.0"),
  generated_at: z.string(),
  dashboard_version: z.string(),
  confidence: z.number().min(0).max(1),
  data_window: z.string(),
});

export const WorkforceDashboardSchema = z.object({
  system_health: SystemHealthSchema,
  agents: z.array(AgentHealthSchema),
  queues: z.array(QueueStatSchema),
  alerts: z.array(AlertSchema),
  cost: CostSnapshotSchema,
  recommendations: z.array(RecommendationSchema),
  executive_summary: ExecutiveSummarySchema,
  supported_admin_actions: z.array(AdminActionSchema),
  meta: WorkforceDashboardMetaSchema,
});

export type AgentStatus = z.infer<typeof AgentStatusSchema>;
export type AgentHealth = z.infer<typeof AgentHealthSchema>;
export type QueueStat = z.infer<typeof QueueStatSchema>;
export type Alert = z.infer<typeof AlertSchema>;
export type CostSnapshot = z.infer<typeof CostSnapshotSchema>;
export type WorkforceRecommendation = z.infer<typeof RecommendationSchema>;
export type ExecutiveSummary = z.infer<typeof ExecutiveSummarySchema>;
export type SystemHealth = z.infer<typeof SystemHealthSchema>;
export type AdminAction = z.infer<typeof AdminActionSchema>;
export type WorkforceDashboard = z.infer<typeof WorkforceDashboardSchema>;

export const WORKFORCE_SCHEMA_VERSION = "1.0" as const;
export const WORKFORCE_DASHBOARD_VERSION = "1.0.0" as const;

export function validateWorkforceDashboard(input: unknown): WorkforceDashboard {
  return WorkforceDashboardSchema.parse(input);
}
