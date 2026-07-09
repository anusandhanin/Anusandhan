import type {
  GraphEdge,
  GraphNode,
  GraphSnapshot,
  GraphStatistics,
  GraphVersion,
  KnowledgeGraphRequest,
  KnowledgeGraphResult,
  ProviderCapabilities,
  ProviderHealth,
  ProviderMetrics,
  SearchRequest,
  SearchResult,
  TraversalRequest,
  TraversalResult,
  ValidationReport,
} from "./types";

/**
 * Canonical Knowledge Graph provider interface. All storage engines
 * (Memory, Postgres, Neo4j, Graphiti, Hybrid, ...) implement this
 * identical contract so business logic never depends on a concrete
 * storage engine.
 */
export interface KnowledgeGraphProvider {
  readonly name: string;
  readonly providerVersion: string;
  readonly capabilities: ProviderCapabilities;

  // Lifecycle
  initialize(): Promise<void>;
  shutdown(): Promise<void>;
  health(): Promise<ProviderHealth>;
  metrics(): Promise<ProviderMetrics>;
  statistics(): Promise<GraphStatistics>;

  // Search
  search(req: SearchRequest): Promise<SearchResult>;
  semanticSearch(req: SearchRequest): Promise<SearchResult>;

  // Node ops
  getNode(id: string): Promise<GraphNode | null>;
  createNode(node: Partial<GraphNode>): Promise<GraphNode>;
  updateNode(id: string, attributes: Record<string, unknown>, reason?: string): Promise<GraphNode>;
  deleteNode(id: string): Promise<boolean>;
  mergeNodes(keepId: string, mergeIds: string[], reason?: string): Promise<GraphNode>;
  splitNode(id: string, into: Array<Partial<GraphNode>>): Promise<GraphNode[]>;

  // Edge ops
  createEdge(edge: Partial<GraphEdge>): Promise<GraphEdge>;
  updateEdge(id: string, patch: Partial<GraphEdge>): Promise<GraphEdge>;
  deleteEdge(id: string): Promise<boolean>;

  // Traversal
  neighbors(id: string, edgeTypes?: string[]): Promise<TraversalResult>;
  traverse(req: TraversalRequest): Promise<TraversalResult>;
  subgraph(ids: string[]): Promise<TraversalResult>;

  // Versioning
  version(id: string): Promise<GraphVersion | null>;
  history(id: string): Promise<GraphVersion[]>;
  rollback(id: string, toVersion: number): Promise<GraphNode>;

  // Validation & snapshots
  validate(): Promise<ValidationReport>;
  export(): Promise<GraphSnapshot>;
  import(snapshot: GraphSnapshot): Promise<void>;

  // High-level canonical entrypoint used by the existing engine
  apply(request: KnowledgeGraphRequest, correlationId?: string): Promise<KnowledgeGraphResult>;
}

export const DEFAULT_CAPABILITIES: ProviderCapabilities = {
  supportsTraversal: true,
  supportsSemanticSearch: false,
  supportsHistory: true,
  supportsVersioning: true,
  supportsEmbeddings: false,
  supportsTransactions: false,
  supportsBatchWrites: false,
  supportsStreaming: false,
  supportsSnapshots: true,
};
