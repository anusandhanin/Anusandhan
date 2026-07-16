/**
 * RC6 — Single Learning Graph facade.
 *
 * Deterministic in-memory composer. Consumers feed whatever they
 * already know (uploads, notes, flashcards, mocks, conversations)
 * and RC6 normalizes it into one node/edge structure anchored on
 * canonical concept IDs from the Unified Learning Knowledge Layer.
 *
 * This module does NOT persist anything. It is a coherence layer:
 * every surface that renders "the graph" reads through here so the
 * shape and vocabulary stay identical across Home, Classroom,
 * Reader, Raman and Exam Hub.
 */

import type {
  GraphEdge, GraphEdgeKind, GraphNode, GraphNodeKind,
  UnifiedGraphSnapshot,
} from "./types";

export type GraphSeed = {
  nodes?: Array<Partial<GraphNode> & { id: string; kind: GraphNodeKind; title: string }>;
  edges?: GraphEdge[];
};

function dedupeNodes(nodes: GraphNode[]): GraphNode[] {
  const map = new Map<string, GraphNode>();
  for (const n of nodes) {
    const prev = map.get(n.id);
    if (!prev) { map.set(n.id, n); continue; }
    map.set(n.id, {
      ...prev,
      ...n,
      metadata: { ...(prev.metadata ?? {}), ...(n.metadata ?? {}) },
    });
  }
  return Array.from(map.values());
}

function dedupeEdges(edges: GraphEdge[]): GraphEdge[] {
  const map = new Map<string, GraphEdge>();
  for (const e of edges) {
    const key = `${e.from}→${e.kind}→${e.to}`;
    const prev = map.get(key);
    if (!prev) { map.set(key, e); continue; }
    map.set(key, {
      ...prev,
      ...e,
      weight: Math.max(prev.weight ?? 0, e.weight ?? 0),
    });
  }
  return Array.from(map.values());
}

export function buildUnifiedGraph(seeds: GraphSeed[]): UnifiedGraphSnapshot {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  for (const seed of seeds) {
    if (seed.nodes) for (const n of seed.nodes) nodes.push(n as GraphNode);
    if (seed.edges) edges.push(...seed.edges);
  }
  return {
    nodes: dedupeNodes(nodes),
    edges: dedupeEdges(edges),
    generatedAt: new Date().toISOString(),
  };
}

export function nodesFor(
  snapshot: UnifiedGraphSnapshot,
  kind: GraphNodeKind,
): GraphNode[] {
  return snapshot.nodes.filter((n) => n.kind === kind);
}

export function neighbours(
  snapshot: UnifiedGraphSnapshot,
  nodeId: string,
  kind?: GraphEdgeKind,
): Array<{ node: GraphNode; edge: GraphEdge }> {
  const byId = new Map(snapshot.nodes.map((n) => [n.id, n]));
  const out: Array<{ node: GraphNode; edge: GraphEdge }> = [];
  for (const e of snapshot.edges) {
    if (kind && e.kind !== kind) continue;
    if (e.from === nodeId) {
      const n = byId.get(e.to); if (n) out.push({ node: n, edge: e });
    } else if (e.to === nodeId) {
      const n = byId.get(e.from); if (n) out.push({ node: n, edge: e });
    }
  }
  return out;
}

export function conceptSubgraph(
  snapshot: UnifiedGraphSnapshot,
  conceptId: string,
): UnifiedGraphSnapshot {
  const nodes = snapshot.nodes.filter(
    (n) => n.id === conceptId || n.conceptId === conceptId,
  );
  const ids = new Set(nodes.map((n) => n.id));
  const edges = snapshot.edges.filter((e) => ids.has(e.from) || ids.has(e.to));
  const referenced = new Set<string>();
  edges.forEach((e) => { referenced.add(e.from); referenced.add(e.to); });
  const missing = snapshot.nodes.filter(
    (n) => referenced.has(n.id) && !ids.has(n.id),
  );
  return {
    nodes: [...nodes, ...missing],
    edges,
    generatedAt: new Date().toISOString(),
  };
}
