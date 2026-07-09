import { z } from "zod";

export const SourceTypeSchema = z.enum([
  "official_website",
  "government_notification",
  "pdf_update",
  "exam_portal",
  "gazette",
  "current_affairs",
  "book",
  "internal_dataset",
  "user_correction",
  "admin_edit",
  "community",
  "api",
]);
export type SourceType = z.infer<typeof SourceTypeSchema>;

export const SourceSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: SourceTypeSchema,
  priority: z.number().min(0).max(1).default(0.5),
  trustScore: z.number().min(0).max(1).default(0.7),
  pollInterval: z.number().int().positive().default(3600),
  authentication: z.record(z.string(), z.unknown()).optional(),
  rateLimits: z
    .object({ perMinute: z.number().optional(), perHour: z.number().optional() })
    .optional(),
  lastSync: z.string().datetime().optional(),
  etag: z.string().optional(),
  checksum: z.string().optional(),
  url: z.string().url().optional(),
  enabled: z.boolean().default(true),
});
export type SyncSource = z.infer<typeof SourceSchema>;

export const ChangeTypeSchema = z.enum([
  "insert",
  "update",
  "delete",
  "rename",
  "merge",
  "split",
  "deprecate",
  "archive",
  "reindex",
]);
export type ChangeType = z.infer<typeof ChangeTypeSchema>;

export const EntityTypeSchema = z.enum([
  "syllabus",
  "chapter",
  "topic",
  "concept",
  "formula",
  "question",
  "answer_key",
  "resource",
  "document",
  "notification",
  "metadata",
  "kg_node",
  "kg_edge",
]);
export type EntityType = z.infer<typeof EntityTypeSchema>;

export const ChangeEventSchema = z.object({
  id: z.string(),
  source: z.string(),
  timestamp: z.string().datetime(),
  entityType: EntityTypeSchema,
  entityId: z.string(),
  changeType: ChangeTypeSchema,
  before: z.unknown().optional(),
  after: z.unknown().optional(),
  confidence: z.number().min(0).max(1),
  affectedResources: z.array(z.string()).default([]),
  status: z
    .enum([
      "detected",
      "validated",
      "ai_reviewed",
      "human_review",
      "approved",
      "published",
      "indexed",
      "rejected",
      "rolled_back",
    ])
    .default("detected"),
  metadata: z.record(z.string(), z.unknown()).optional(),
});
export type ChangeEvent = z.infer<typeof ChangeEventSchema>;

export type ApprovalDecision = "auto_approve" | "human_review" | "admin_approval" | "reject";

export interface Version {
  id: string;
  entityId: string;
  entityType: EntityType;
  major: number;
  minor: number;
  patch: number;
  createdAt: string;
  createdBy: string;
  changeSummary: string;
  sourceVersion?: string;
  checksum: string;
  payload: unknown;
}

export interface AuditRecord {
  id: string;
  actor: string;
  action: string;
  entityType: EntityType;
  entityId: string;
  reason?: string;
  source?: string;
  before?: unknown;
  after?: unknown;
  timestamp: string;
  durationMs?: number;
}

export interface SyncMetrics {
  syncsStarted: number;
  syncsCompleted: number;
  syncsFailed: number;
  changesDetected: number;
  changesApproved: number;
  changesRejected: number;
  rollbacks: number;
  avgApprovalMs: number;
  embeddingUpdates: number;
  kgUpdates: number;
  indexUpdates: number;
}

export type SyncEventName =
  | "CorpusSyncStarted"
  | "SourceChecked"
  | "ChangesDetected"
  | "ValidationCompleted"
  | "KnowledgeGraphUpdated"
  | "EmbeddingsUpdated"
  | "IndexUpdated"
  | "PublicationApproved"
  | "CorpusPublished"
  | "RollbackStarted"
  | "RollbackCompleted"
  | "SyncCompleted"
  | "SyncFailed";

export interface SyncEvent<T = unknown> {
  name: SyncEventName;
  at: string;
  payload: T;
}
