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

/**
 * Hybrid provider — composes multiple providers by responsibility:
 *   • metadata    → Postgres
 *   • relationships → Neo4j
 *   • embeddings  → Graphiti / vector store
 * Falls back to the primary provider for anything unrouted.
 */
export type HybridComposition = {
  primary: KnowledgeGraphProvider;
  metadata?: KnowledgeGraphProvider;
  relationships?: KnowledgeGraphProvider;
  embeddings?: KnowledgeGraphProvider;
};

export class HybridKnowledgeGraphProvider implements KnowledgeGraphProvider {
  readonly name = "hybrid";
  readonly providerVersion = "1.0";
  readonly capabilities = {
    ...DEFAULT_CAPABILITIES,
    supportsSemanticSearch: true,
    supportsEmbeddings: true,
    supportsTransactions: false,
    supportsBatchWrites: true,
  };

  constructor(private composition: HybridComposition) {}

  private meta() { return this.composition.metadata ?? this.composition.primary; }
  private rels() { return this.composition.relationships ?? this.composition.primary; }
  private emb() { return this.composition.embeddings ?? this.composition.primary; }

  async initialize(): Promise<void> {
    await Promise.all(Object.values(this.composition).map((p) => p?.initialize?.()));
  }
  async shutdown(): Promise<void> {
    await Promise.all(Object.values(this.composition).map((p) => p?.shutdown?.()));
  }
  async health(): Promise<ProviderHealth> {
    return this.composition.primary.health();
  }
  async metrics(): Promise<ProviderMetrics> {
    return this.composition.primary.metrics();
  }
  async statistics(): Promise<GraphStatistics> {
    return this.meta().statistics();
  }
  async apply(r: KnowledgeGraphRequest, correlationId?: string): Promise<KnowledgeGraphResult> {
    return this.composition.primary.apply(r, correlationId);
  }
  async search(r: SearchRequest): Promise<SearchResult> {
    return r.semantic ? this.emb().semanticSearch(r) : this.meta().search(r);
  }
  async semanticSearch(r: SearchRequest): Promise<SearchResult> { return this.emb().semanticSearch(r); }
  async getNode(id: string): Promise<GraphNode | null> { return this.meta().getNode(id); }
  async createNode(n: Partial<GraphNode>): Promise<GraphNode> { return this.meta().createNode(n); }
  async updateNode(id: string, a: Record<string, unknown>, reason?: string): Promise<GraphNode> { return this.meta().updateNode(id, a, reason); }
  async deleteNode(id: string): Promise<boolean> { return this.meta().deleteNode(id); }
  async mergeNodes(k: string, m: string[], reason?: string): Promise<GraphNode> { return this.meta().mergeNodes(k, m, reason); }
  async splitNode(id: string, i: Array<Partial<GraphNode>>): Promise<GraphNode[]> { return this.meta().splitNode(id, i); }
  async createEdge(e: Partial<GraphEdge>): Promise<GraphEdge> { return this.rels().createEdge(e); }
  async updateEdge(id: string, p: Partial<GraphEdge>): Promise<GraphEdge> { return this.rels().updateEdge(id, p); }
  async deleteEdge(id: string): Promise<boolean> { return this.rels().deleteEdge(id); }
  async neighbors(id: string, t?: string[]): Promise<TraversalResult> { return this.rels().neighbors(id, t); }
  async traverse(r: TraversalRequest): Promise<TraversalResult> { return this.rels().traverse(r); }
  async subgraph(ids: string[]): Promise<TraversalResult> { return this.rels().subgraph(ids); }
  async version(id: string): Promise<GraphVersion | null> { return this.meta().version(id); }
  async history(id: string): Promise<GraphVersion[]> { return this.meta().history(id); }
  async rollback(id: string, to: number): Promise<GraphNode> { return this.meta().rollback(id, to); }
  async validate(): Promise<ValidationReport> { return this.composition.primary.validate(); }
  async export(): Promise<GraphSnapshot> { return this.composition.primary.export(); }
  async import(s: GraphSnapshot): Promise<void> { return this.composition.primary.import(s); }
}
