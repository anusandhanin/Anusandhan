/**
 * Mind Maps V3 — global search + path highlighting.
 *
 * Ranks nodes by a small relevance score and returns the ancestor path
 * for each hit so the UI can expand collapsed parents and pulse the
 * destination.
 */
import type { GraphNode } from "./graph";
import { indexNodes, pathTo } from "./graph";

export interface SearchHit {
  id: string;
  title: string;
  /** Ancestor titles from root down to (but not including) the hit. */
  breadcrumb: string[];
  /** Ordered ids of the ancestor chain — the UI expands each one. */
  expandIds: string[];
  score: number;
  /** Character positions of the matched substring, if any. */
  matchStart: number;
  matchEnd: number;
}

function scoreOf(title: string, q: string): number {
  const t = title.toLowerCase();
  const qq = q.toLowerCase();
  const idx = t.indexOf(qq);
  if (idx < 0) return 0;
  let score = 100 - idx * 4; // earlier match wins
  if (idx === 0) score += 40;
  if (t === qq) score += 60;
  // exact word start
  if (idx > 0 && /\s/.test(t[idx - 1] ?? "")) score += 15;
  return score;
}

export function searchNodes(root: GraphNode, query: string, limit = 20): SearchHit[] {
  const q = query.trim();
  if (!q) return [];
  const idx = indexNodes(root);
  const hits: SearchHit[] = [];
  idx.forEach((n) => {
    const s = scoreOf(n.title, q);
    if (s <= 0) return;
    const chain = pathTo(root, n.id);
    hits.push({
      id: n.id,
      title: n.title,
      breadcrumb: chain.slice(0, -1).map((c) => c.title),
      expandIds: chain.slice(0, -1).map((c) => c.id),
      score: s,
      matchStart: n.title.toLowerCase().indexOf(q.toLowerCase()),
      matchEnd: n.title.toLowerCase().indexOf(q.toLowerCase()) + q.length,
    });
  });
  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, limit);
}
