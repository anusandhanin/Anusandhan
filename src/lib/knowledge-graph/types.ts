import type {
  GraphNode,
  GraphEdge,
  KnowledgeGraphRequest,
  KnowledgeGraphResult,
  GraphStatisticsSchema,
} from "@/lib/schema/knowledge-graph";
import type { z } from "zod";

export type GraphStatistics = z.infer<typeof GraphStatisticsSchema>;

export type ProviderCapabilities = {
  supportsTraversal: boolean;
  supportsSemanticSearch: boolean;
  supportsHistory: boolean;
  supportsVersioning: boolean;
  supportsEmbeddings: boolean;
  supportsTransactions: boolean;
  supportsBatchWrites: boolean;
  supportsStreaming: boolean;
  supportsSnapshots: boolean;
};

export type ProviderHealth = {
  status: "healthy" | "degraded" | "down";
  latency_ms?: number;
  provider_version: string;
  message?: string;
};

export type ProviderMetrics = {
  latency_ms: number;
  query_count: number;
  mutation_count: number;
  cache_hit_ratio: number;
  storage_bytes: number;
  error_rate: number;
  provider_version: string;
};

export type TraversalRequest = {
  start_id: string;
  edge_types?: string[];
  depth: number;
};

export type TraversalResult = {
  nodes: GraphNode[];
  edges: GraphEdge[];
};

export type SearchRequest = {
  query: string;
  types?: string[];
  limit?: number;
  semantic?: boolean;
};

export type SearchResult = {
  nodes: GraphNode[];
};

export type ValidationReport = {
  ok: boolean;
  issues: Array<{ code: string; message: string; severity: "info" | "warning" | "error" }>;
};

export type GraphSnapshot = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  exported_at: string;
};

export type { GraphNode, GraphEdge, KnowledgeGraphRequest, KnowledgeGraphResult };
export type {
  NodeType,
  EdgeType,
  GraphMutation,
} from "@/lib/schema/knowledge-graph";

export type GraphVersion = {
  version: number;
  timestamp: string;
  agent: string;
  reason?: string;
};
