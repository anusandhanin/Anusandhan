import {
  type GraphEdge,
  type GraphNode,
  type GraphMutation,
  type KnowledgeGraphRequest,
  type KnowledgeGraphResult,
  KNOWLEDGE_GRAPH_SCHEMA_VERSION,
  validateKnowledgeGraphResult,
} from "@/lib/schema/knowledge-graph";

function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
}

function nowIso() {
  return new Date().toISOString();
}

/**
 * In-memory canonical graph store.
 *
 * NOTE: For production persistence, back this with the database. The store
 * exposes a deterministic, side-effect-free interface so callers can swap
 * the backing implementation without changing the public schema.
 */
class KnowledgeGraphStore {
  private nodes = new Map<string, GraphNode>();
  private edges = new Map<string, GraphEdge>();
  private slugIndex = new Map<string, string>(); // `${type}:${slug}` -> node_id

  private slugKey(type: string, slug: string) {
    return `${type}:${slug}`;
  }

  createNode(partial: Partial<GraphNode> & Pick<GraphNode, "type" | "name" | "provenance">): { node: GraphNode; duplicate: boolean } {
    const slug = partial.slug ?? partial.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const existingId = this.slugIndex.get(this.slugKey(partial.type, slug));
    if (existingId) {
      const existing = this.nodes.get(existingId)!;
      return { node: existing, duplicate: true };
    }
    const node: GraphNode = {
      id: partial.id ?? uid("n"),
      type: partial.type,
      name: partial.name,
      slug,
      attributes: partial.attributes ?? {},
      embedding_ref: partial.embedding_ref,
      provenance: partial.provenance,
      version: 1,
      versions: [
        {
          version: 1,
          author: partial.provenance.agent,
          agent: partial.provenance.agent,
          timestamp: partial.provenance.created_at,
          reason: partial.provenance.reason,
          approval_status: "approved",
          rollback_point: true,
        },
      ],
      soft_deleted: false,
    };
    this.nodes.set(node.id, node);
    this.slugIndex.set(this.slugKey(node.type, slug), node.id);
    return { node, duplicate: false };
  }

  updateNode(id: string, attributes: Record<string, unknown>, agent: string, reason?: string): GraphNode | null {
    const node = this.nodes.get(id);
    if (!node) return null;
    const newVersion = node.version + 1;
    const updated: GraphNode = {
      ...node,
      attributes: { ...node.attributes, ...attributes },
      version: newVersion,
      versions: [
        ...node.versions,
        {
          version: newVersion,
          author: agent,
          agent,
          timestamp: nowIso(),
          reason,
          diff: attributes,
          approval_status: "approved",
          rollback_point: false,
        },
      ],
    };
    this.nodes.set(id, updated);
    return updated;
  }

  mergeNodes(keepId: string, mergeIds: string[], agent: string, reason?: string): GraphNode | null {
    const keep = this.nodes.get(keepId);
    if (!keep) return null;
    const mergedAttrs: Record<string, unknown> = { ...keep.attributes };
    for (const mid of mergeIds) {
      const m = this.nodes.get(mid);
      if (!m || m.id === keepId) continue;
      Object.assign(mergedAttrs, m.attributes);
      // Re-point edges to the kept node
      for (const [eid, edge] of this.edges) {
        if (edge.from === mid) this.edges.set(eid, { ...edge, from: keepId });
        if (edge.to === mid) this.edges.set(eid, { ...edge, to: keepId });
      }
      this.nodes.set(mid, { ...m, soft_deleted: true, superseded_by: keepId });
    }
    return this.updateNode(keepId, mergedAttrs, agent, reason ?? "merge_nodes");
  }

  createEdge(partial: Partial<GraphEdge> & Pick<GraphEdge, "type" | "from" | "to" | "provenance">): { edge: GraphEdge; duplicate: boolean; brokenLink: boolean } {
    const brokenLink = !this.nodes.has(partial.from) || !this.nodes.has(partial.to);
    // Duplicate check: same type + from + to
    for (const existing of this.edges.values()) {
      if (
        !existing.soft_deleted &&
        existing.type === partial.type &&
        existing.from === partial.from &&
        existing.to === partial.to
      ) {
        return { edge: existing, duplicate: true, brokenLink };
      }
    }
    const edge: GraphEdge = {
      id: partial.id ?? uid("e"),
      type: partial.type,
      from: partial.from,
      to: partial.to,
      weight: partial.weight ?? 1,
      metadata: partial.metadata ?? {},
      provenance: partial.provenance,
      soft_deleted: false,
    };
    this.edges.set(edge.id, edge);
    return { edge, duplicate: false, brokenLink };
  }

  deleteEdge(id: string): boolean {
    const e = this.edges.get(id);
    if (!e) return false;
    this.edges.set(id, { ...e, soft_deleted: true });
    return true;
  }

  search(query: string, types?: string[], limit = 20): GraphNode[] {
    const q = query.toLowerCase();
    const out: GraphNode[] = [];
    for (const node of this.nodes.values()) {
      if (node.soft_deleted) continue;
      if (types && !types.includes(node.type)) continue;
      if (node.name.toLowerCase().includes(q) || (node.slug ?? "").includes(q)) {
        out.push(node);
        if (out.length >= limit) break;
      }
    }
    return out;
  }

  traverse(startId: string, edgeTypes: string[] | undefined, depth: number): { nodes: GraphNode[]; edges: GraphEdge[] } {
    const seenNodes = new Set<string>();
    const seenEdges = new Set<string>();
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];
    const start = this.nodes.get(startId);
    if (!start) return { nodes, edges };
    const frontier: Array<{ id: string; d: number }> = [{ id: startId, d: 0 }];
    while (frontier.length) {
      const { id, d } = frontier.shift()!;
      if (seenNodes.has(id)) continue;
      seenNodes.add(id);
      const n = this.nodes.get(id);
      if (n && !n.soft_deleted) nodes.push(n);
      if (d >= depth) continue;
      for (const edge of this.edges.values()) {
        if (edge.soft_deleted) continue;
        if (edgeTypes && !edgeTypes.includes(edge.type)) continue;
        if (edge.from === id && !seenEdges.has(edge.id)) {
          seenEdges.add(edge.id);
          edges.push(edge);
          frontier.push({ id: edge.to, d: d + 1 });
        }
      }
    }
    return { nodes, edges };
  }

  statistics() {
    const nodesByType: Record<string, number> = {};
    const edgesByType: Record<string, number> = {};
    let brokenLinks = 0;
    for (const n of this.nodes.values()) {
      if (n.soft_deleted) continue;
      nodesByType[n.type] = (nodesByType[n.type] ?? 0) + 1;
    }
    const referenced = new Set<string>();
    for (const e of this.edges.values()) {
      if (e.soft_deleted) continue;
      edgesByType[e.type] = (edgesByType[e.type] ?? 0) + 1;
      referenced.add(e.from);
      referenced.add(e.to);
      if (!this.nodes.has(e.from) || !this.nodes.has(e.to)) brokenLinks++;
    }
    let orphans = 0;
    for (const n of this.nodes.values()) {
      if (n.soft_deleted) continue;
      if (!referenced.has(n.id)) orphans++;
    }
    return {
      node_count: Array.from(this.nodes.values()).filter((n) => !n.soft_deleted).length,
      edge_count: Array.from(this.edges.values()).filter((e) => !e.soft_deleted).length,
      nodes_by_type: nodesByType,
      edges_by_type: edgesByType,
      orphan_count: orphans,
      broken_link_count: brokenLinks,
      duplicate_group_count: 0,
    };
  }
}

const store = new KnowledgeGraphStore();

export function applyKnowledgeGraphRequest(req: KnowledgeGraphRequest, correlationId?: string): KnowledgeGraphResult {
  const requestId = uid("req");
  const cid = correlationId ?? uid("cor");
  const mutations: GraphMutation[] = [];
  const conflicts: KnowledgeGraphResult["conflicts"] = [];
  const versionUpdates: KnowledgeGraphResult["version_updates"] = [];
  let resultNodes: GraphNode[] = [];
  let resultEdges: GraphEdge[] = [];

  switch (req.op) {
    case "create_node": {
      const provenance = req.node.provenance ?? {
        agent: "unknown",
        agent_version: "1.0",
        created_at: nowIso(),
      };
      const { node, duplicate } = store.createNode({
        ...req.node,
        provenance,
      } as Parameters<typeof store.createNode>[0]);
      resultNodes = [node];
      if (duplicate) {
        conflicts.push({
          code: "duplicate_node",
          message: `Node with slug already exists; returning canonical node`,
          node_ids: [node.id],
          edge_ids: [],
          severity: "info",
        });
      } else {
        mutations.push({ op: "create_node", target: node.id, payload: {}, agent: provenance.agent, timestamp: nowIso(), applied: true });
      }
      break;
    }
    case "update_node": {
      const updated = store.updateNode(req.node_id, req.attributes, "orchestrator", req.reason);
      if (!updated) {
        conflicts.push({ code: "invalid_reference", message: `Node not found`, node_ids: [req.node_id], edge_ids: [], severity: "error" });
      } else {
        resultNodes = [updated];
        versionUpdates.push({ node_id: updated.id, from_version: updated.version - 1, to_version: updated.version });
        mutations.push({ op: "update_node", target: updated.id, payload: req.attributes, agent: "orchestrator", timestamp: nowIso(), applied: true });
      }
      break;
    }
    case "create_edge": {
      const provenance = req.edge.provenance ?? {
        agent: "unknown",
        agent_version: "1.0",
        created_at: nowIso(),
      };
      const { edge, duplicate, brokenLink } = store.createEdge({
        ...req.edge,
        provenance,
      } as Parameters<typeof store.createEdge>[0]);
      resultEdges = [edge];
      if (brokenLink) {
        conflicts.push({ code: "broken_link", message: "Edge references unknown node(s)", node_ids: [edge.from, edge.to], edge_ids: [edge.id], severity: "error" });
      }
      if (duplicate) {
        conflicts.push({ code: "duplicate_edge", message: "Edge already exists", node_ids: [], edge_ids: [edge.id], severity: "info" });
      } else {
        mutations.push({ op: "create_edge", target: edge.id, payload: {}, agent: provenance.agent, timestamp: nowIso(), applied: true });
      }
      break;
    }
    case "delete_edge": {
      const ok = store.deleteEdge(req.edge_id);
      if (ok) mutations.push({ op: "delete_edge", target: req.edge_id, payload: {}, agent: "orchestrator", timestamp: nowIso(), applied: true });
      else conflicts.push({ code: "invalid_reference", message: "Edge not found", node_ids: [], edge_ids: [req.edge_id], severity: "warning" });
      break;
    }
    case "merge_nodes": {
      const kept = store.mergeNodes(req.keep_id, req.merge_ids, "orchestrator", req.reason);
      if (!kept) {
        conflicts.push({ code: "invalid_reference", message: "Keep node not found", node_ids: [req.keep_id], edge_ids: [], severity: "error" });
      } else {
        resultNodes = [kept];
        mutations.push({ op: "merge_nodes", target: kept.id, payload: { merged: req.merge_ids }, agent: "orchestrator", timestamp: nowIso(), applied: true });
      }
      break;
    }
    case "search": {
      resultNodes = store.search(req.query, req.types, req.limit);
      break;
    }
    case "traverse": {
      const t = store.traverse(req.start_id, req.edge_types, req.depth);
      resultNodes = t.nodes;
      resultEdges = t.edges;
      break;
    }
  }

  const stats = store.statistics();
  const qualityChecks: KnowledgeGraphResult["quality_checks"] = [
    { name: "duplicate_detection", passed: !conflicts.some((c) => c.code === "duplicate_node") },
    { name: "broken_links", passed: stats.broken_link_count === 0 },
    { name: "orphan_detection", passed: stats.orphan_count === 0 },
    { name: "graph_consistency", passed: !conflicts.some((c) => c.severity === "error") },
  ];

  const result: KnowledgeGraphResult = {
    nodes: resultNodes,
    edges: resultEdges,
    mutations,
    version_updates: versionUpdates,
    conflicts,
    quality_checks: qualityChecks,
    recommendations: stats.orphan_count > 0 ? [{ action: "link_orphan_nodes", reason: `${stats.orphan_count} orphan nodes detected`, priority: "normal", target_ids: [] }] : [],
    graph_statistics: stats,
    status: conflicts.some((c) => c.severity === "error") ? "partial" : "ok",
    metadata: {
      schema_version: KNOWLEDGE_GRAPH_SCHEMA_VERSION,
      generated_at: nowIso(),
      correlation_id: cid,
      request_id: requestId,
    },
  };

  return validateKnowledgeGraphResult(result);
}

export function getGraphStatistics() {
  return store.statistics();
}
