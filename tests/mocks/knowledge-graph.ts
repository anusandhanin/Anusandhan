export interface MockNode {
  id: string;
  label: string;
  type: string;
  version: number;
}
export interface MockEdge {
  from: string;
  to: string;
  kind: string;
}

export function createMockKnowledgeGraph() {
  const nodes = new Map<string, MockNode>();
  const edges: MockEdge[] = [];
  return {
    upsertNode(node: MockNode) {
      const existing = nodes.get(node.id);
      const merged = { ...node, version: (existing?.version ?? 0) + 1 };
      nodes.set(node.id, merged);
      return merged;
    },
    upsertEdge(edge: MockEdge) {
      edges.push(edge);
      return edge;
    },
    query({ from }: { from?: string } = {}) {
      const outgoing = edges.filter((e) => !from || e.from === from);
      return { nodes: [...nodes.values()], edges: outgoing };
    },
    reset() {
      nodes.clear();
      edges.length = 0;
    },
    snapshot() {
      return { nodes: [...nodes.values()], edges: [...edges] };
    },
  };
}

export type MockKnowledgeGraph = ReturnType<typeof createMockKnowledgeGraph>;
