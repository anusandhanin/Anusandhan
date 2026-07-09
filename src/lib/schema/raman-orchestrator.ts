import { z } from "zod";

/**
 * Raman AI Orchestrator - Canonical Schema v1.0
 * Frozen public contract for the central coordination engine.
 */
export const RAMAN_ORCHESTRATOR_SCHEMA_VERSION = "1.0" as const;

export const OrchestratorEventTypeSchema = z.enum([
  "student.registered",
  "student.logged_in",
  "student.session_started",
  "student.session_finished",
  "student.uploaded_pdf",
  "student.uploaded_image",
  "student.uploaded_notes",
  "student.asked_question",
  "student.selected_exam",
  "student.started_mock",
  "student.finished_mock",
  "student.generated_notes",
  "student.generated_flashcards",
  "student.completed_mission",
  "student.completed_revision",
  "student.earned_achievement",
  "student.changed_goal",
  "exam.added",
  "exam.updated",
  "syllabus.updated",
  "pyq.uploaded",
  "mock.published",
  "notification.failed",
  "provider.failed",
  "ocr.failed",
  "embedding.completed",
  "content.approved",
  "content.rejected",
  "admin.triggered_sync",
  "admin.rebuilt_exam",
  "admin.forced_retry",
  "admin.switched_provider",
]);
export type OrchestratorEventType = z.infer<typeof OrchestratorEventTypeSchema>;

export const WorkflowTypeSchema = z.enum([
  "sequential",
  "parallel",
  "conditional",
  "retry",
  "loop",
  "scheduled",
  "manual",
  "background",
  "streaming",
  "long_running",
]);

export const WorkerCapabilitySchema = z.object({
  worker_id: z.string(),
  name: z.string(),
  version: z.string(),
  events: z.array(OrchestratorEventTypeSchema).default([]),
  capabilities: z.array(z.string()).default([]),
  health: z.enum(["healthy", "degraded", "down", "unknown"]).default("unknown"),
  avg_latency_ms: z.number().nonnegative().optional(),
  success_rate: z.number().min(0).max(1).optional(),
  cost_per_call: z.number().nonnegative().optional(),
  load: z.number().min(0).max(1).optional(),
}).passthrough();
export type WorkerCapability = z.infer<typeof WorkerCapabilitySchema>;

export const RetryPolicySchema = z.object({
  max_attempts: z.number().int().min(0).default(3),
  backoff: z.enum(["none", "linear", "exponential"]).default("exponential"),
  initial_delay_ms: z.number().nonnegative().default(500),
  switch_provider_on_fail: z.boolean().default(true),
}).passthrough();

export const TaskSchema = z.object({
  id: z.string(),
  worker: z.string(),
  action: z.string(),
  depends_on: z.array(z.string()).default([]),
  priority: z.enum(["low", "normal", "high", "critical"]).default("normal"),
  timeout_ms: z.number().nonnegative().default(60000),
  estimated_duration_ms: z.number().nonnegative().optional(),
  estimated_cost_usd: z.number().nonnegative().optional(),
  required_models: z.array(z.string()).default([]),
  required_permissions: z.array(z.string()).default([]),
  required_data: z.array(z.string()).default([]),
  required_worker_version: z.string().optional(),
  retry_policy: RetryPolicySchema.optional(),
  input: z.record(z.string(), z.unknown()).optional(),
}).passthrough();
export type OrchestratorTask = z.infer<typeof TaskSchema>;

export const QualityCheckSchema = z.object({
  name: z.enum([
    "accuracy",
    "completeness",
    "formatting",
    "schema",
    "citation",
    "curriculum_alignment",
    "duplicate_detection",
    "safety",
    "hallucination",
  ]),
  required: z.boolean().default(true),
}).passthrough();

export const FallbackPlanSchema = z.object({
  strategy: z.enum(["retry", "switch_provider", "switch_model", "degrade", "escalate", "abort"]),
  target: z.string().optional(),
  notes: z.string().optional(),
}).passthrough();

export const AlertSchema = z.object({
  level: z.enum(["info", "warning", "error", "critical"]),
  code: z.string(),
  message: z.string(),
  worker: z.string().optional(),
}).passthrough();

export const RecommendationSchema = z.object({
  action: z.string(),
  reason: z.string(),
  priority: z.enum(["low", "normal", "high"]).default("normal"),
}).passthrough();

export const OrchestratorMetadataSchema = z.object({
  schema_version: z.literal(RAMAN_ORCHESTRATOR_SCHEMA_VERSION),
  generated_at: z.string(),
  correlation_id: z.string(),
  workflow_id: z.string(),
  execution_id: z.string(),
});

export const OrchestratorEventSchema = z.object({
  type: OrchestratorEventTypeSchema,
  payload: z.record(z.string(), z.unknown()).default({}),
  student_id: z.string().optional(),
  exam_id: z.string().optional(),
  correlation_id: z.string().optional(),
  occurred_at: z.string().optional(),
}).passthrough();
export type OrchestratorEvent = z.infer<typeof OrchestratorEventSchema>;

export const OrchestratorPlanSchema = z.object({
  workflow: z.object({
    id: z.string(),
    name: z.string(),
    type: WorkflowTypeSchema,
    trigger_event: OrchestratorEventTypeSchema,
    version: z.string().default("1.0"),
  }).passthrough(),
  execution_plan: z.array(TaskSchema),
  dependencies: z.array(z.object({ from: z.string(), to: z.string() })).default([]),
  parallel_steps: z.array(z.array(z.string())).default([]),
  estimated_cost: z.number().nonnegative().default(0),
  estimated_duration: z.number().nonnegative().default(0),
  selected_workers: z.array(z.string()).default([]),
  selected_models: z.array(z.string()).default([]),
  selected_provider: z.string().default("auto"),
  events: z.array(z.string()).default([]),
  quality_checks: z.array(QualityCheckSchema).default([]),
  fallback_plan: FallbackPlanSchema,
  retry_strategy: RetryPolicySchema,
  alerts: z.array(AlertSchema).default([]),
  recommendations: z.array(RecommendationSchema).default([]),
  status: z.enum(["planned", "running", "paused", "completed", "failed", "cancelled"]).default("planned"),
  metadata: OrchestratorMetadataSchema,
}).passthrough();

export type OrchestratorPlan = z.infer<typeof OrchestratorPlanSchema>;

export function validateOrchestratorPlan(plan: unknown): OrchestratorPlan {
  return OrchestratorPlanSchema.parse(plan);
}

export function safeParseOrchestratorPlan(plan: unknown) {
  return OrchestratorPlanSchema.safeParse(plan);
}
