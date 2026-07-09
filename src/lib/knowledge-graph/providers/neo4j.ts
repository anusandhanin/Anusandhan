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
 * Neo4j provider stub.
 *
 * TODO: Translate graph operations into Cypher. e.g.
 *   CREATE (n:Concept {id: $id, name: $name}) ...
 *   MATCH (a)-[r:PREREQUISITE]->(b) ...
 * Neo4j is NOT required at runtime; this stub compiles without the
 * driver installed and errors only when actually invoked.
 */
export class Neo4jKnowledgeGraphProvider implements KnowledgeGraphProvider {
  readonly name = "neo4j";
  readonly providerVersion = "0.1-stub";
  readonly capabilities = {
    ...DEFAULT_CAPABILITIES,
    supportsSemanticSearch: false,
    supportsTransactions: true,
    supportsStreaming: true,
  };

  private unavailable(): never {
    throw new ProviderUnavailableError(this.name, "Neo4j driver not installed");
  }

  async initialize(): Promise<void> {}
  async shutdown(): Promise<void> {}
  async health(): Promise<ProviderHealth> { return { status: "down", provider_version: this.providerVersion, message: "stub" }; }
  async metrics(): Promise<ProviderMetrics> {
    return { latency_ms: 0, query_count: 0, mutation_count: 0, cache_hit_ratio: 0, storage_bytes: 0, error_rate: 0, provider_version: this.providerVersion };
  }
  async statistics(): Promise<GraphStatistics> {
    return { node_count: 0, edge_count: 0, nodes_by_type: {}, edges_by_type: {}, orphan_count: 0, broken_link_count: 0, duplicate_group_count: 0 };
  }
  async apply(_r: KnowledgeGraphRequest): Promise<KnowledgeGraphResult> { this.unavailable(); }
  async search(_r: SearchRequest): Promise<SearchResult> { this.unavailable(); }
  async semanticSearch(_r: SearchRequest): Promise<SearchResult> { this.unavailable(); }
  async getNode(_id: string): Promise<GraphNode | null> { this.unavailable(); }
  async createNode(_n: Partial<GraphNode>): Promise<GraphNode> { this.unavailable(); }
  async updateNode(_id: string, _a: Record<string, unknown>): Promise<GraphNode> { this.unavailable(); }
  async deleteNode(_id: string): Promise<boolean> { this.unavailable(); }
  async mergeNodes(_k: string, _m: string[]): Promise<GraphNode> { this.unavailable(); }
  async splitNode(_id: string, _i: Array<Partial<GraphNode>>): Promise<GraphNode[]> { this.unavailable(); }
  async createEdge(_e: Partial<GraphEdge>): Promise<GraphEdge> { this.unavailable(); }
  async updateEdge(_id: string, _p: Partial<GraphEdge>): Promise<GraphEdge> { this.unavailable(); }
  async deleteEdge(_id: string): Promise<boolean> { this.unavailable(); }
  async neighbors(_id: string): Promise<TraversalResult> { this.unavailable(); }
  async traverse(_r: TraversalRequest): Promise<TraversalResult> { this.unavailable(); }
  async subgraph(_ids: string[]): Promise<TraversalResult> { this.unavailable(); }
  async version(_id: string): Promise<GraphVersion | null> { this.unavailable(); }
  async history(_id: string): Promise<GraphVersion[]> { this.unavailable(); }
  async rollback(_id: string, _to: number): Promise<GraphNode> { this.unavailable(); }
  async validate(): Promise<ValidationReport> { return { ok: true, issues: [] }; }
  async export(): Promise<GraphSnapshot> { this.unavailable(); }
  async import(_s: GraphSnapshot): Promise<void> { this.unavailable(); }
}
