/**
 * Mind Maps V4 — Adaptive layout engine.
 *
 * Chooses spacing / algorithm tier based on node count while preserving
 * user-positioned nodes (marked `pinned`). The route's ReactFlow layout
 * call passes the resulting `LayoutSpec` to its existing dagre / elk
 * runner — this module never touches DOM.
 */

export type LayoutTier = "compact" | "comfortable" | "spacious" | "dense";

export interface LayoutSpec {
  tier: LayoutTier;
  nodeSep: number;
  rankSep: number;
  edgeMinLength: number;
  animate: boolean;
  batchCommits: boolean;
  /** Whether we should keep pinned positions during autolayout. */
  respectPinned: boolean;
}

export function chooseLayout(nodeCount: number, reducedMotion = false): LayoutSpec {
  let tier: LayoutTier;
  let nodeSep: number;
  let rankSep: number;
  if (nodeCount <= 20) {
    tier = "spacious";
    nodeSep = 80;
    rankSep = 140;
  } else if (nodeCount <= 80) {
    tier = "comfortable";
    nodeSep = 56;
    rankSep = 110;
  } else if (nodeCount <= 300) {
    tier = "compact";
    nodeSep = 40;
    rankSep = 90;
  } else {
    tier = "dense";
    nodeSep = 28;
    rankSep = 72;
  }
  return {
    tier,
    nodeSep,
    rankSep,
    edgeMinLength: 1,
    animate: !reducedMotion && nodeCount < 200,
    batchCommits: nodeCount >= 200,
    respectPinned: true,
  };
}

/** Detect obvious overlaps in a fixed-position graph.
 * O(n²) — the caller should skip it for maps above ~1k nodes. */
export interface XYBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  pinned?: boolean;
}
export function findOverlaps(boxes: XYBox[]): Array<[string, string]> {
  const pairs: Array<[string, string]> = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) {
        pairs.push([a.id, b.id]);
      }
    }
  }
  return pairs;
}
