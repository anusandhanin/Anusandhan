import {
  applyKnowledgeGraphRequest,
  getGraphStatistics,
} from "@/lib/knowledge-graph.server";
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
} from "../types";
import { NodeNotFoundError } from "../errors";
import { DEFAULT_CAPABILITIES, type KnowledgeGraphProvider } from "../provider";

/**
 * Memory provider — wraps the existing in-memory Knowledge Graph engine.
 * This is the default provider and preserves all current behavior.
 */
export class MemoryKnowledgeGraphProvider implements KnowledgeGraphProvider {
  readonly name = "memory";
  readonly providerVersion = "1.0";
  readonly capabilities: ProviderCapabilities = {
    ...DEFAULT_CAPABILITIES,
    supportsBatchWrites: true,
  };

  private queries = 0;
  private mutations = 0;
  private errors = 0;
  private totalLatency = 0;

  async initialize(): Promise<void> {}
  async shutdown(): Promise<void> {}

  async health(): Promise<ProviderHealth> {
    return { status: "healthy", provider_version: this.providerVersion };
  }

  async metrics(): Promise<ProviderMetrics> {
    const total = this.queries + this.mutations || 1;
    return {
      latency_ms: this.totalLatency / total,
      query_count: this.queries,
      mutation_count: this.mutations,
      cache_hit_ratio: 0,
      storage_bytes: 0,
      error_rate: this.errors / total,
      provider_version: this.providerVersion,
    };
  }

  async statistics(): Promise<GraphStatistics> {
    return getGraphStatistics();
  }

  private track<T>(kind: "query" | "mutation", fn: () => T): T {
    const start = Date.now();
    try {
      const out = fn();
      if (kind === "query") this.queries++;
      else this.mutations++;
      return out;
    } catch (e) {
      this.errors++;
      throw e;
    } finally {
      this.totalLatency += Date.now() - start;
    }
  }

  async apply(request: KnowledgeGraphRequest, correlationId?: string): Promise<KnowledgeGraphResult> {
    return this.track(request.op === "search" || request.op === "traverse" ? "query" : "mutation", () =>
      applyKnowledgeGraphRequest(request, correlationId),
    );
  }

  async search(req: SearchRequest): Promise<SearchResult> {
    const r = await this.apply({ op: "search", query: req.query, types: req.types as never, limit: req.limit ?? 20, semantic: !!req.semantic });
    return { nodes: r.nodes };
  }

  async semanticSearch(req: SearchRequest): Promise<SearchResult> {
    return this.search({ ...req, semantic: true });
  }

  async getNode(id: string): Promise<GraphNode | null> {
    const r = await this.apply({ op: "traverse", start_id: id, depth: 1 });
    return r.nodes.find((n) => n.id === id) ?? null;
  }

  async createNode(node: Partial<GraphNode>): Promise<GraphNode> {
    const r = await this.apply({ op: "create_node", node: node as never });
    return r.nodes[0];
  }

  async updateNode(id: string, attributes: Record<string, unknown>, reason?: string): Promise<GraphNode> {
    const r = await this.apply({ op: "update_node", node_id: id, attributes, reason });
    const n = r.nodes[0];
    if (!n) throw new NodeNotFoundError(id);
    return n;
  }

  async deleteNode(_id: string): Promise<boolean> {
    // Soft-delete not exposed by request schema yet; caller uses merge/supersede.
    return false;
  }

  async mergeNodes(keepId: string, mergeIds: string[], reason?: string): Promise<GraphNode> {
    const r = await this.apply({ op: "merge_nodes", keep_id: keepId, merge_ids: mergeIds, reason });
    const n = r.nodes[0];
    if (!n) throw new NodeNotFoundError(keepId);
    return n;
  }

  async splitNode(_id: string, _into: Array<Partial<GraphNode>>): Promise<GraphNode[]> {
    return [];
  }

  async createEdge(edge: Partial<GraphEdge>): Promise<GraphEdge> {
    const r = await this.apply({ op: "create_edge", edge: edge as never });
    return r.edges[0];
  }

  async updateEdge(_id: string, _patch: Partial<GraphEdge>): Promise<GraphEdge> {
    throw new Error("updateEdge not implemented in memory provider");
  }

  async deleteEdge(id: string): Promise<boolean> {
    const r = await this.apply({ op: "delete_edge", edge_id: id });
    return r.mutations.length > 0;
  }

  async neighbors(id: string, edgeTypes?: string[]): Promise<TraversalResult> {
    const r = await this.apply({ op: "traverse", start_id: id, edge_types: edgeTypes as never, depth: 1 });
    return { nodes: r.nodes, edges: r.edges };
  }

  async traverse(req: TraversalRequest): Promise<TraversalResult> {
    const r = await this.apply({ op: "traverse", start_id: req.start_id, edge_types: req.edge_types as never, depth: req.depth });
    return { nodes: r.nodes, edges: r.edges };
  }

  async subgraph(ids: string[]): Promise<TraversalResult> {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];
    for (const id of ids) {
      const t = await this.traverse({ start_id: id, depth: 1 });
      nodes.push(...t.nodes);
      edges.push(...t.edges);
    }
    return { nodes, edges };
  }

  async version(id: string): Promise<GraphVersion | null> {
    const n = await this.getNode(id);
    if (!n) return null;
    const v = n.versions.at(-1);
    return v ? { version: v.version, timestamp: v.timestamp, agent: v.agent, reason: v.reason } : null;
  }

  async history(id: string): Promise<GraphVersion[]> {
    const n = await this.getNode(id);
    return (n?.versions ?? []).map((v) => ({ version: v.version, timestamp: v.timestamp, agent: v.agent, reason: v.reason }));
  }

  async rollback(_id: string, _to: number): Promise<GraphNode> {
    throw new Error("rollback not implemented in memory provider");
  }

  async validate(): Promise<ValidationReport> {
    const stats = await this.statistics();
    const issues: ValidationReport["issues"] = [];
    if (stats.broken_link_count > 0) issues.push({ code: "broken_link", message: `${stats.broken_link_count} broken links`, severity: "error" });
    if (stats.orphan_count > 0) issues.push({ code: "orphan_node", message: `${stats.orphan_count} orphan nodes`, severity: "warning" });
    return { ok: issues.every((i) => i.severity !== "error"), issues };
  }

  async export(): Promise<GraphSnapshot> {
    // Existing engine does not expose full dump; snapshots are additive.
    return { nodes: [], edges: [], exported_at: new Date().toISOString() };
  }

  async import(_snapshot: GraphSnapshot): Promise<void> {
    // No-op stub — future implementation will restore nodes/edges.
  }
}
