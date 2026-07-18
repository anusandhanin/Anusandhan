/**
 * Learning Graph — the intelligence backbone.
 *
 *   Student → Capability → Artifact → Concept → Mastery → Recommendation → Next Capability
 *
 * A single directed graph that ties Raman, Search, Recommendations,
 * Continue Learning, Analytics and Quest into one model. Every other
 * runtime module writes here as a side-effect; consumers (Phase 3+)
 * read via `graph.neighbors()` / `graph.pathTo()`.
 *
 * Pure, deterministic, in-memory. No persistence yet.
 */

import type { GraphEdge, GraphEdgeKind, GraphNode, GraphNodeKind } from "./types";

const NODES = new Map<string, GraphNode>();
const OUT = new Map<string, GraphEdge[]>();
const IN = new Map<string, GraphEdge[]>();

function push(map: Map<string, GraphEdge[]>, key: string, edge: GraphEdge) {
  const list = map.get(key);
  if (list) list.push(edge);
  else map.set(key, [edge]);
}

export const graph = {
  upsertNode(node: GraphNode): GraphNode {
    const existing = NODES.get(node.id);
    const merged: GraphNode = existing ? { ...existing, ...node, data: { ...existing.data, ...node.data } } : node;
    NODES.set(node.id, merged);
    return merged;
  },

  getNode(id: string): GraphNode | undefined {
    return NODES.get(id);
  },

  listNodes(kind?: GraphNodeKind): GraphNode[] {
    const all = Array.from(NODES.values());
    return kind ? all.filter((n) => n.kind === kind) : all;
  },

  upsertEdge(edge: GraphEdge): GraphEdge {
    // Deduplicate (from,to,kind)
    const outgoing = OUT.get(edge.from);
    const dup = outgoing?.find((e) => e.to === edge.to && e.kind === edge.kind);
    if (dup) {
      if (edge.weight !== undefined) dup.weight = edge.weight;
      return dup;
    }
    push(OUT, edge.from, edge);
    push(IN, edge.to, edge);
    return edge;
  },

  neighbors(nodeId: string, kind?: GraphEdgeKind): GraphEdge[] {
    const out = OUT.get(nodeId) ?? [];
    return kind ? out.filter((e) => e.kind === kind) : out;
  },

  incoming(nodeId: string, kind?: GraphEdgeKind): GraphEdge[] {
    const inc = IN.get(nodeId) ?? [];
    return kind ? inc.filter((e) => e.kind === kind) : inc;
  },

  // Mastery convenience — mastery lives as node data on `mastery:<user>:<concept>`.
  setMastery(userId: string, conceptId: string, value: number): void {
    const id = `mastery:${userId}:${conceptId}`;
    this.upsertNode({ id, kind: "mastery", data: { userId, conceptId, value } });
    this.upsertEdge({ from: `stu:${userId}`, to: id, kind: "mastered", weight: value });
    this.upsertEdge({ from: id, to: `con:${conceptId}`, kind: "covers", weight: value });
  },

  getMastery(userId: string, conceptId: string): number {
    const node = NODES.get(`mastery:${userId}:${conceptId}`);
    return typeof node?.data?.value === "number" ? (node.data.value as number) : 0;
  },

  // Very small path finder — BFS along `prerequisite`/`derivedFrom` edges.
  pathTo(fromId: string, toId: string, maxDepth = 6): string[] | undefined {
    if (fromId === toId) return [fromId];
    const queue: Array<{ id: string; path: string[] }> = [{ id: fromId, path: [fromId] }];
    const seen = new Set<string>([fromId]);
    while (queue.length) {
      const { id, path } = queue.shift()!;
      if (path.length > maxDepth) continue;
      for (const edge of OUT.get(id) ?? []) {
        if (edge.to === toId) return [...path, edge.to];
        if (seen.has(edge.to)) continue;
        seen.add(edge.to);
        queue.push({ id: edge.to, path: [...path, edge.to] });
      }
    }
    return undefined;
  },
};

export function __resetGraph(): void {
  NODES.clear();
  OUT.clear();
  IN.clear();
}
