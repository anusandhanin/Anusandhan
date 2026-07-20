/**
 * Mind Maps V4 — Large-map optimisation helpers.
 *
 * Pure viewport math + throttling flags. The route feeds these into
 * ReactFlow's `nodesDraggable`, `nodesConnectable`, and its own
 * culling filter.
 */

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
  width: number;
  height: number;
}

export interface CullableNode {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  parentId?: string;
}

/** Return the subset of nodes visible in (or near) the viewport. */
export function cullNodes(
  nodes: CullableNode[],
  vp: Viewport,
  paddingPct = 0.35,
): CullableNode[] {
  const padX = (vp.width / vp.zoom) * paddingPct;
  const padY = (vp.height / vp.zoom) * paddingPct;
  const left = -vp.x / vp.zoom - padX;
  const top = -vp.y / vp.zoom - padY;
  const right = left + vp.width / vp.zoom + padX * 2;
  const bottom = top + vp.height / vp.zoom + padY * 2;
  return nodes.filter(
    (n) => n.x + n.w >= left && n.x <= right && n.y + n.h >= top && n.y <= bottom,
  );
}

export interface PerfProfile {
  virtualizeNodes: boolean;
  progressiveEdges: boolean;
  lazyDetails: boolean;
  batchUpdates: boolean;
  animateEdges: boolean;
  minimapInterval: number; // ms between minimap redraws
  hoverThrottleMs: number;
}

export function profileFor(nodeCount: number): PerfProfile {
  if (nodeCount < 100) {
    return {
      virtualizeNodes: false,
      progressiveEdges: false,
      lazyDetails: false,
      batchUpdates: false,
      animateEdges: true,
      minimapInterval: 33,
      hoverThrottleMs: 0,
    };
  }
  if (nodeCount < 500) {
    return {
      virtualizeNodes: false,
      progressiveEdges: true,
      lazyDetails: true,
      batchUpdates: true,
      animateEdges: true,
      minimapInterval: 80,
      hoverThrottleMs: 30,
    };
  }
  if (nodeCount < 2000) {
    return {
      virtualizeNodes: true,
      progressiveEdges: true,
      lazyDetails: true,
      batchUpdates: true,
      animateEdges: false,
      minimapInterval: 180,
      hoverThrottleMs: 60,
    };
  }
  return {
    virtualizeNodes: true,
    progressiveEdges: true,
    lazyDetails: true,
    batchUpdates: true,
    animateEdges: false,
    minimapInterval: 320,
    hoverThrottleMs: 100,
  };
}

/** RAF-throttler for hot handlers such as `onNodeDrag`. */
export function rafThrottle<T extends (...args: never[]) => void>(fn: T): T {
  let scheduled = false;
  let lastArgs: unknown[] | null = null;
  const wrapped = (...args: unknown[]) => {
    lastArgs = args;
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      if (lastArgs) fn(...(lastArgs as never[]));
    });
  };
  return wrapped as unknown as T;
}
