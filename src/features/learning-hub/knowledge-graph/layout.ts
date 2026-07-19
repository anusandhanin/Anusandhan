/**
 * Radial tidy-tree layout for a KnowledgeGraph.
 * Pure and deterministic — output feeds the SVG canvas.
 */
import type { KnowledgeGraph } from "./types";

export interface LaidOutNode {
  id: string;
  x: number;
  y: number;
  depth: number;
}

export interface LayoutResult {
  positions: Map<string, LaidOutNode>;
  width: number;
  height: number;
}

export function layoutGraph(
  graph: KnowledgeGraph,
  visible: Set<string>,
  opts: { columnWidth?: number; rowHeight?: number } = {},
): LayoutResult {
  const columnWidth = opts.columnWidth ?? 220;
  const rowHeight = opts.rowHeight ?? 46;

  const positions = new Map<string, LaidOutNode>();
  const rootIds = graph.nodes
    .filter((n) => n.parentId === null && visible.has(n.id))
    .map((n) => n.id);

  let cursor = 0;
  let maxDepth = 0;

  const walk = (id: string, depth: number): number => {
    const kids = (graph.children.get(id) ?? []).filter((k) => visible.has(k));
    if (kids.length === 0) {
      const y = cursor * rowHeight + rowHeight / 2;
      cursor++;
      positions.set(id, { id, x: depth * columnWidth + 80, y, depth });
      maxDepth = Math.max(maxDepth, depth);
      return y;
    }
    const childYs = kids.map((k) => walk(k, depth + 1));
    const y = (childYs[0]! + childYs[childYs.length - 1]!) / 2;
    positions.set(id, { id, x: depth * columnWidth + 80, y, depth });
    maxDepth = Math.max(maxDepth, depth);
    return y;
  };

  for (const r of rootIds) walk(r, 0);

  return {
    positions,
    width: (maxDepth + 1) * columnWidth + 200,
    height: Math.max(cursor * rowHeight + rowHeight, 320),
  };
}
