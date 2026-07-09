import type { KnowledgeGraphProvider } from "../provider";
import { DEFAULT_CAPABILITIES } from "../provider";
import type {
  GraphEdge,
  GraphNode,
  GraphSnapshot,
  GraphStatistics,
  GraphVersion,
  KnowledgeGraphRequest,
  KnowledgeGraphResult,
  ProviderHealth,
  ProviderMetrics,
  SearchRequest,
  SearchResult,
  TraversalRequest,
  TraversalResult,
  ValidationReport,
} from "../types";
import { ProviderUnavailableError } from "../errors";

/**
 * PostgreSQL provider stub.
 *
 * TODO: Translate graph operations into relational storage using
 * `graph_nodes(id, type, attributes jsonb, version, ...)` and
 * `graph_edges(id, type, from_id, to_id, metadata jsonb, ...)`.
 * This stub compiles without a schema and defers execution.
 */
export class PostgresKnowledgeGraphProvider implements KnowledgeGraphProvider {
  readonly name = "postgres";
  readonly providerVersion = "0.1-stub";
  readonly capabilities = {
    ...DEFAULT_CAPABILITIES,
    supportsTransactions: true,
    supportsBatchWrites: true,
  };

  private unavailable(): never {
    throw new ProviderUnavailableError(this.name, "Postgres provider not yet configured");
  }

  async initialize(): Promise<void> {}
  async shutdown(): Promise<void> {}
  async health(): Promise<ProviderHealth> {
    return { status: "down", provider_version: this.providerVersion, message: "stub" };
  }
  async metrics(): Promise<ProviderMetrics> {
    return { latency_ms: 0, query_count: 0, mutation_count: 0, cache_hit_ratio: 0, storage_bytes: 0, error_rate: 0, provider_version: this.providerVersion };
  }
  async statistics(): Promise<GraphStatistics> {
    return { node_count: 0, edge_count: 0, nodes_by_type: {}, edges_by_type: {}, orphan_count: 0, broken_link_count: 0, duplicate_group_count: 0 };
  }
  async apply(_req: KnowledgeGraphRequest): Promise<KnowledgeGraphResult> { this.unavailable(); }
  async search(_req: SearchRequest): Promise<SearchResult> { this.unavailable(); }
  async semanticSearch(_req: SearchRequest): Promise<SearchResult> { this.unavailable(); }
  async getNode(_id: string): Promise<GraphNode | null> { this.unavailable(); }
  async createNode(_node: Partial<GraphNode>): Promise<GraphNode> { this.unavailable(); }
  async updateNode(_id: string, _attrs: Record<string, unknown>): Promise<GraphNode> { this.unavailable(); }
  async deleteNode(_id: string): Promise<boolean> { this.unavailable(); }
  async mergeNodes(_keep: string, _merge: string[]): Promise<GraphNode> { this.unavailable(); }
  async splitNode(_id: string, _into: Array<Partial<GraphNode>>): Promise<GraphNode[]> { this.unavailable(); }
  async createEdge(_edge: Partial<GraphEdge>): Promise<GraphEdge> { this.unavailable(); }
  async updateEdge(_id: string, _patch: Partial<GraphEdge>): Promise<GraphEdge> { this.unavailable(); }
  async deleteEdge(_id: string): Promise<boolean> { this.unavailable(); }
  async neighbors(_id: string): Promise<TraversalResult> { this.unavailable(); }
  async traverse(_req: TraversalRequest): Promise<TraversalResult> { this.unavailable(); }
  async subgraph(_ids: string[]): Promise<TraversalResult> { this.unavailable(); }
  async version(_id: string): Promise<GraphVersion | null> { this.unavailable(); }
  async history(_id: string): Promise<GraphVersion[]> { this.unavailable(); }
  async rollback(_id: string, _to: number): Promise<GraphNode> { this.unavailable(); }
  async validate(): Promise<ValidationReport> { return { ok: true, issues: [] }; }
  async export(): Promise<GraphSnapshot> { this.unavailable(); }
  async import(_s: GraphSnapshot): Promise<void> { this.unavailable(); }
}
