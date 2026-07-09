import { z } from "zod";

/**
 * Raman Knowledge Graph Engine - Canonical Schema v1.0
 * Frozen public contract for the canonical knowledge layer of Anusandhan.
 */
export const KNOWLEDGE_GRAPH_SCHEMA_VERSION = "1.0" as const;

export const NodeTypeSchema = z.enum([
  "exam",
  "subject",
  "chapter",
  "topic",
  "subtopic",
  "concept",
  "learning_objective",
  "competency",
  "skill",
  "difficulty",
  "question",
  "pyq",
  "mock_question",
  "explanation",
  "formula",
  "definition",
  "fact",
  "diagram",
  "mind_map",
  "flashcard",
  "revision_sheet",
  "notes",
  "summary",
  "video",
  "pdf",
  "image",
  "reference",
  "citation",
  "mission",
  "student",
  "attempt",
  "score",
  "mastery",
  "recommendation",
  "notification",
  "achievement",
  "conversation",
]);
export type NodeType = z.infer<typeof NodeTypeSchema>;

export const EdgeTypeSchema = z.enum([
  "supports",
  "depends_on",
  "prerequisite",
  "parent",
  "child",
  "related",
  "alternative",
  "frequently_confused_with",
  "appears_in",
  "asked_in",
  "derived_from",
  "explains",
  "references",
  "generates",
  "strengthens",
  "weakens",
  "revises",
  "mastered_by",
  "attempted_by",
  "recommended_to",
  "created_by",
  "approved_by",
  "updated_by",
  "supersedes",
]);
export type EdgeType = z.infer<typeof EdgeTypeSchema>;

export const ProvenanceSchema = z.object({
  agent: z.string(),
  agent_version: z.string().default("1.0"),
  source: z.string().optional(),
  reason: z.string().optional(),
  created_at: z.string(),
});

export const NodeVersionSchema = z.object({
  version: z.number().int().positive(),
  author: z.string(),
  agent: z.string(),
  timestamp: z.string(),
  reason: z.string().optional(),
  diff: z.record(z.string(), z.any()).optional(),
  approval_status: z.enum(["draft", "pending", "approved", "rejected", "rolled_back"]).default("approved"),
  rollback_point: z.boolean().default(false),
});

export const GraphNodeSchema = z.object({
  id: z.string(),
  type: NodeTypeSchema,
  name: z.string(),
  slug: z.string().optional(),
  attributes: z.record(z.string(), z.any()).default({}),
  embedding_ref: z.string().optional(),
  provenance: ProvenanceSchema,
  version: z.number().int().positive().default(1),
  versions: z.array(NodeVersionSchema).default([]),
  soft_deleted: z.boolean().default(false),
  superseded_by: z.string().optional(),
});
export type GraphNode = z.infer<typeof GraphNodeSchema>;

export const GraphEdgeSchema = z.object({
  id: z.string(),
  type: EdgeTypeSchema,
  from: z.string(),
  to: z.string(),
  weight: z.number().min(0).max(1).default(1),
  metadata: z.record(z.string(), z.any()).default({}),
  provenance: ProvenanceSchema,
  soft_deleted: z.boolean().default(false),
});
export type GraphEdge = z.infer<typeof GraphEdgeSchema>;

export const MutationSchema = z.object({
  op: z.enum([
    "create_node",
    "update_node",
    "version_node",
    "merge_nodes",
    "split_node",
    "soft_delete_node",
    "restore_node",
    "create_edge",
    "delete_edge",
  ]),
  target: z.string(),
  payload: z.record(z.string(), z.any()).default({}),
  agent: z.string(),
  timestamp: z.string(),
  applied: z.boolean().default(true),
});
export type GraphMutation = z.infer<typeof MutationSchema>;

export const ConflictSchema = z.object({
  code: z.enum([
    "duplicate_node",
    "duplicate_edge",
    "broken_link",
    "orphan_node",
    "prerequisite_cycle",
    "invalid_reference",
    "invalid_citation",
    "version_mismatch",
    "type_mismatch",
  ]),
  message: z.string(),
  node_ids: z.array(z.string()).default([]),
  edge_ids: z.array(z.string()).default([]),
  severity: z.enum(["info", "warning", "error"]).default("warning"),
});

export const QualityCheckSchema = z.object({
  name: z.enum([
    "duplicate_detection",
    "broken_links",
    "orphan_detection",
    "reference_validation",
    "prerequisite_validation",
    "citation_validation",
    "graph_consistency",
  ]),
  passed: z.boolean(),
  details: z.string().optional(),
});

export const RecommendationSchema = z.object({
  action: z.string(),
  reason: z.string(),
  priority: z.enum(["low", "normal", "high"]).default("normal"),
  target_ids: z.array(z.string()).default([]),
});

export const GraphStatisticsSchema = z.object({
  node_count: z.number().int().nonnegative(),
  edge_count: z.number().int().nonnegative(),
  nodes_by_type: z.record(z.string(), z.number()).default({}),
  edges_by_type: z.record(z.string(), z.number()).default({}),
  orphan_count: z.number().int().nonnegative().default(0),
  broken_link_count: z.number().int().nonnegative().default(0),
  duplicate_group_count: z.number().int().nonnegative().default(0),
});

export const GraphMetadataSchema = z.object({
  schema_version: z.literal(KNOWLEDGE_GRAPH_SCHEMA_VERSION),
  generated_at: z.string(),
  correlation_id: z.string(),
  request_id: z.string(),
});

export const KnowledgeGraphResultSchema = z.object({
  nodes: z.array(GraphNodeSchema).default([]),
  edges: z.array(GraphEdgeSchema).default([]),
  mutations: z.array(MutationSchema).default([]),
  version_updates: z.array(z.object({
    node_id: z.string(),
    from_version: z.number().int().nonnegative(),
    to_version: z.number().int().positive(),
  })).default([]),
  conflicts: z.array(ConflictSchema).default([]),
  quality_checks: z.array(QualityCheckSchema).default([]),
  recommendations: z.array(RecommendationSchema).default([]),
  graph_statistics: GraphStatisticsSchema,
  status: z.enum(["ok", "partial", "failed"]).default("ok"),
  metadata: GraphMetadataSchema,
});
export type KnowledgeGraphResult = z.infer<typeof KnowledgeGraphResultSchema>;

// ---- Operation Request Schemas ----

export const CreateNodeRequestSchema = z.object({
  op: z.literal("create_node"),
  node: GraphNodeSchema.partial({ id: true, version: true, versions: true, soft_deleted: true }),
});

export const UpdateNodeRequestSchema = z.object({
  op: z.literal("update_node"),
  node_id: z.string(),
  attributes: z.record(z.string(), z.any()),
  reason: z.string().optional(),
});

export const CreateEdgeRequestSchema = z.object({
  op: z.literal("create_edge"),
  edge: GraphEdgeSchema.partial({ id: true, soft_deleted: true, weight: true, metadata: true }),
});

export const DeleteEdgeRequestSchema = z.object({
  op: z.literal("delete_edge"),
  edge_id: z.string(),
});

export const MergeNodesRequestSchema = z.object({
  op: z.literal("merge_nodes"),
  keep_id: z.string(),
  merge_ids: z.array(z.string()).min(1),
  reason: z.string().optional(),
});

export const SearchRequestSchema = z.object({
  op: z.literal("search"),
  query: z.string(),
  types: z.array(NodeTypeSchema).optional(),
  limit: z.number().int().positive().max(200).default(20),
  semantic: z.boolean().default(false),
});

export const TraverseRequestSchema = z.object({
  op: z.literal("traverse"),
  start_id: z.string(),
  edge_types: z.array(EdgeTypeSchema).optional(),
  depth: z.number().int().min(1).max(6).default(2),
});

export const KnowledgeGraphRequestSchema = z.discriminatedUnion("op", [
  CreateNodeRequestSchema,
  UpdateNodeRequestSchema,
  CreateEdgeRequestSchema,
  DeleteEdgeRequestSchema,
  MergeNodesRequestSchema,
  SearchRequestSchema,
  TraverseRequestSchema,
]);
export type KnowledgeGraphRequest = z.infer<typeof KnowledgeGraphRequestSchema>;

export function validateKnowledgeGraphResult(result: unknown): KnowledgeGraphResult {
  return KnowledgeGraphResultSchema.parse(result);
}
