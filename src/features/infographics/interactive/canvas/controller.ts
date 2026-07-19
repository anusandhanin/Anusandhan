/**
 * Interactive Canvas controller.
 *
 * Pure state machine over `InteractiveNode` graphs. The UI renders the
 * nodes and forwards click/keyboard events; this module tracks selection,
 * expansion, reveal order and derives what should be visible in each
 * (mode, reveal) combination.
 */

import type {
  InteractiveNode,
  InteractiveSession,
  RevealMode,
  StudyMode,
} from "../types";

export interface CanvasState {
  session: InteractiveSession;
  selection: string[];
  expanded: Set<string>;
  revealedOrder: string[];
}

export function initCanvas(
  session: InteractiveSession,
  nodes: InteractiveNode[],
): CanvasState {
  const revealed: string[] =
    session.reveal === "all-visible" ? nodes.map((n) => n.id) : [];
  return {
    session,
    selection: [],
    expanded: new Set(),
    revealedOrder: revealed,
  };
}

export function toggleExpand(state: CanvasState, id: string): CanvasState {
  const expanded = new Set(state.expanded);
  if (expanded.has(id)) expanded.delete(id);
  else expanded.add(id);
  return { ...state, expanded };
}

export function selectNode(
  state: CanvasState,
  id: string,
  additive = false,
): CanvasState {
  const selection = additive ? [...new Set([...state.selection, id])] : [id];
  return { ...state, selection };
}

export function clearSelection(state: CanvasState): CanvasState {
  return { ...state, selection: [] };
}

export function revealNext(
  state: CanvasState,
  nodes: InteractiveNode[],
): CanvasState {
  if (state.session.reveal === "all-visible") return state;
  const remaining = nodes
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .find((n) => !state.revealedOrder.includes(n.id));
  if (!remaining) return state;
  return {
    ...state,
    revealedOrder: [...state.revealedOrder, remaining.id],
    session: {
      ...state.session,
      currentNodeId: remaining.id,
      updatedAt: new Date().toISOString(),
    },
  };
}

export function setMode(state: CanvasState, mode: StudyMode): CanvasState {
  return {
    ...state,
    session: { ...state.session, mode, updatedAt: new Date().toISOString() },
  };
}

export function setReveal(
  state: CanvasState,
  reveal: RevealMode,
  nodes: InteractiveNode[],
): CanvasState {
  const revealedOrder =
    reveal === "all-visible" ? nodes.map((n) => n.id) : [];
  return {
    ...state,
    session: { ...state.session, reveal, updatedAt: new Date().toISOString() },
    revealedOrder,
  };
}

export function isVisible(state: CanvasState, id: string): boolean {
  if (state.session.reveal === "all-visible") return true;
  return state.revealedOrder.includes(id);
}

export function isExpanded(state: CanvasState, id: string): boolean {
  return state.expanded.has(id);
}
