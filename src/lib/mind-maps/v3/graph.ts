/**
 * Mind Maps V3 — knowledge-graph helpers.
 *
 * Pure, side-effect-free algorithms for:
 *   • cross-linking two nodes with a labelled edge
 *   • deduping nodes when comparing / merging maps
 *   • traversing a set of connected nodes to build an "Explain this path"
 *     narration payload
 *   • detecting cycles introduced by cross-links (allowed, but the UI
 *     should draw them with a curved edge, not a straight one)
 *
 * The functions work on lightweight generic shapes so they don't couple
 * to the V2 route file's `MindMap` type — the route can adapt.
 */
import type { CrossLink, EdgeLabel } from "./types";

export interface GraphNode {
  id: string;
  title: string;
  children?: GraphNode[];
}

/** Flatten a tree into a Map<id, node>. */
export function indexNodes(root: GraphNode): Map<string, GraphNode> {
  const out = new Map<string, GraphNode>();
  const walk = (n: GraphNode) => { out.set(n.id, n); n.children?.forEach(walk); };
  walk(root);
  return out;
}

/** Return the ancestor chain from root → node (inclusive). */
export function pathTo(root: GraphNode, id: string): GraphNode[] {
  const stack: GraphNode[] = [];
  const dfs = (n: GraphNode): boolean => {
    stack.push(n);
    if (n.id === id) return true;
    for (const c of n.children ?? []) if (dfs(c)) return true;
    stack.pop();
    return false;
  };
  return dfs(root) ? [...stack] : [];
}

/** Add a cross-link if it doesn't already exist. */
export function addCrossLink(
  links: CrossLink[],
  from: string,
  to: string,
  label: EdgeLabel,
  note?: string,
): CrossLink[] {
  if (from === to) return links;
  const exists = links.some((l) => l.from === from && l.to === to && l.label === label);
  if (exists) return links;
  return [...links, { from, to, label, note, createdAt: Date.now() }];
}

/** Detect whether the combined tree + cross-links contain a cycle
 *  reachable from `startId`. Used only to pick the edge renderer. */
export function hasCycleFrom(
  root: GraphNode,
  links: CrossLink[],
  startId: string,
): boolean {
  const index = indexNodes(root);
  const adj = new Map<string, string[]>();
  const push = (a: string, b: string) => {
    const arr = adj.get(a) ?? []; arr.push(b); adj.set(a, arr);
  };
  const walk = (n: GraphNode) => { n.children?.forEach((c) => { push(n.id, c.id); walk(c); }); };
  walk(root);
  for (const l of links) push(l.from, l.to);

  const seen = new Set<string>(), stack = new Set<string>();
  const dfs = (id: string): boolean => {
    if (!index.has(id)) return false;
    if (stack.has(id)) return true;
    if (seen.has(id)) return false;
    seen.add(id); stack.add(id);
    for (const next of adj.get(id) ?? []) if (dfs(next)) return true;
    stack.delete(id);
    return false;
  };
  return dfs(startId);
}

/** Loose title-based dedupe used by compare/merge. Same subject prefix,
 *  case-insensitive, alphanumerics only. */
export function keyOf(title: string): string {
  return title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/** Compare two maps and return: shared (by key), unique to A, unique to B.
 *  Uses only titles — good enough for a comparison map overlay. */
export function compareMaps(rootA: GraphNode, rootB: GraphNode) {
  const a = indexNodes(rootA), b = indexNodes(rootB);
  const ka = new Map<string, GraphNode>();
  const kb = new Map<string, GraphNode>();
  a.forEach((n) => ka.set(keyOf(n.title), n));
  b.forEach((n) => kb.set(keyOf(n.title), n));

  const shared: { a: GraphNode; b: GraphNode }[] = [];
  const onlyA: GraphNode[] = [];
  const onlyB: GraphNode[] = [];
  ka.forEach((na, k) => { const nb = kb.get(k); if (nb) shared.push({ a: na, b: nb }); else onlyA.push(na); });
  kb.forEach((nb, k) => { if (!ka.has(k)) onlyB.push(nb); });

  return { shared, onlyA, onlyB };
}

/** Merge two maps under a synthetic root, deduping by title. Shared
 *  children keep the "A" branch and drop the "B" duplicate. */
export function mergeMaps(
  rootA: GraphNode, rootB: GraphNode, title: string,
): GraphNode {
  const seen = new Set<string>();
  const stripDupes = (n: GraphNode): GraphNode => {
    const k = keyOf(n.title);
    if (seen.has(k)) return { ...n, children: [] };
    seen.add(k);
    return { ...n, children: (n.children ?? []).map(stripDupes) };
  };
  return {
    id: `merge-${Date.now()}`,
    title,
    children: [stripDupes(rootA), stripDupes(rootB)],
  };
}

/** Build an ordered narration payload for "Explain this path" from a set
 *  of selected node ids. The order follows the tree pre-order so the
 *  explanation reads top-down. */
export function pathNarration(root: GraphNode, ids: string[]): { id: string; title: string }[] {
  const want = new Set(ids);
  const out: { id: string; title: string }[] = [];
  const walk = (n: GraphNode) => {
    if (want.has(n.id)) out.push({ id: n.id, title: n.title });
    n.children?.forEach(walk);
  };
  walk(root);
  return out;
}
