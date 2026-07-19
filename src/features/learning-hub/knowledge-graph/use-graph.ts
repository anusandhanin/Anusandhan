/**
 * useGraph — state hook: expand/collapse, focus, search.
 * Pure client state; no persistence yet (persistence slot documented).
 */
import { useCallback, useMemo, useState } from "react";
import type { KnowledgeGraph, GraphNode, NodeState } from "./types";

export interface UseGraphOptions {
  initialExpanded?: string[];
}

export interface UseGraphResult {
  expanded: Set<string>;
  focusId: string | null;
  search: string;
  filter: NodeState | "all";
  matches: GraphNode[];
  visibleNodeIds: Set<string>;
  toggle: (id: string) => void;
  expandAll: () => void;
  collapseAll: () => void;
  focus: (id: string | null) => void;
  setSearch: (q: string) => void;
  setFilter: (f: NodeState | "all") => void;
}

export function useGraph(graph: KnowledgeGraph, opts: UseGraphOptions = {}): UseGraphResult {
  const rootIds = useMemo(
    () => graph.nodes.filter((n) => n.parentId === null).map((n) => n.id),
    [graph],
  );
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(opts.initialExpanded ?? rootIds),
  );
  const [focusId, setFocusId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<NodeState | "all">("all");

  const toggle = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const expandAll = useCallback(() => {
    setExpanded(new Set(graph.nodes.map((n) => n.id)));
  }, [graph]);

  const collapseAll = useCallback(() => {
    setExpanded(new Set(rootIds));
  }, [rootIds]);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q && filter === "all") return [];
    return graph.nodes.filter((n) => {
      const matchQ = !q || n.label.toLowerCase().includes(q);
      const matchF = filter === "all" || n.state === filter;
      return matchQ && matchF;
    });
  }, [graph, search, filter]);

  const visibleNodeIds = useMemo(() => {
    const visible = new Set<string>();
    // Focus mode: only the focused subtree + ancestors.
    const acceptAncestor = (id: string) => {
      let cur: string | null = id;
      while (cur) {
        visible.add(cur);
        const parent: string | null = graph.byId.get(cur)?.parentId ?? null;
        cur = parent;
      }
    };
    const acceptSubtree = (id: string) => {
      visible.add(id);
      const kids = graph.children.get(id) ?? [];
      for (const k of kids) {
        if (expanded.has(id)) acceptSubtree(k);
      }
    };

    if (focusId) {
      acceptAncestor(focusId);
      acceptSubtree(focusId);
      return visible;
    }

    for (const root of rootIds) acceptSubtree(root);
    return visible;
  }, [graph, expanded, focusId, rootIds]);

  return {
    expanded,
    focusId,
    search,
    filter,
    matches,
    visibleNodeIds,
    toggle,
    expandAll,
    collapseAll,
    focus: setFocusId,
    setSearch,
    setFilter,
  };
}
