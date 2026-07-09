import type { KnowledgeGraph } from "../graph/knowledge-graph";
import type { KGEntity } from "../types";

export interface MindMapNode {
  id: string;
  title: string;
  type: string;
  children: MindMapNode[];
}

/** Build a hierarchical mind map rooted at a topic entity. */
export function buildMindMap(graph: KnowledgeGraph, rootId: string, maxDepth = 3): MindMapNode | null {
  const root = graph.get(rootId);
  if (!root) return null;
  const visited = new Set<string>([rootId]);
  const walk = (node: KGEntity, depth: number): MindMapNode => ({
    id: node.id,
    title: node.title,
    type: node.type,
    children:
      depth >= maxDepth
        ? []
        : graph
            .neighbors(node.id, 1)
            .filter((n) => !visited.has(n.id) && (visited.add(n.id), true))
            .map((n) => walk(n, depth + 1)),
  });
  return walk(root, 0);
}

/** Build mind maps for every topic/chapter node. */
export function buildAllMindMaps(graph: KnowledgeGraph): MindMapNode[] {
  const roots = graph.allEntities().filter((e) => e.type === "Topic" || e.type === "Chapter");
  return roots.map((r) => buildMindMap(graph, r.id)).filter((n): n is MindMapNode => Boolean(n));
}
