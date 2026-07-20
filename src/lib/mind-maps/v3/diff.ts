/**
 * Mind Maps V3 — structural diff between two snapshots.
 *
 * Node-level categorisation used by the Branch Diff Viewer and the
 * Compare Maps overlay. Purely by node id and title — no positional
 * coupling to the layout.
 */
import type { GraphNode } from "./graph";
import { indexNodes, keyOf } from "./graph";

export type ChangeKind = "added" | "removed" | "modified" | "unchanged";

export interface NodeChange {
  id: string;
  title: string;
  kind: ChangeKind;
  /** For modified nodes: the previous title, if any. */
  previousTitle?: string;
  /** Human-readable reason the diff engine assigned this category. */
  reason: string;
}

/**
 * Compare two snapshots and return one entry per node id union.
 * Rules:
 *  - id in B only  → added
 *  - id in A only  → removed
 *  - id in both, title changed → modified (with reason)
 *  - id in both, title identical → unchanged
 *  - title-key collision across differing ids is surfaced as modified
 *    (renamed subtree), not as add/remove pair.
 */
export function diffSnapshots(prev: GraphNode, next: GraphNode): NodeChange[] {
  const a = indexNodes(prev);
  const b = indexNodes(next);

  // Build title-key indexes for rename heuristic.
  const bByKey = new Map<string, string>(); // title-key -> nextId
  b.forEach((n, id) => bByKey.set(keyOf(n.title), id));

  const out: NodeChange[] = [];
  const consumedInB = new Set<string>();

  a.forEach((na, id) => {
    const nb = b.get(id);
    if (nb) {
      if (nb.title === na.title) {
        out.push({ id, title: na.title, kind: "unchanged", reason: "identical" });
      } else {
        out.push({
          id,
          title: nb.title,
          previousTitle: na.title,
          kind: "modified",
          reason: "title changed",
        });
      }
      consumedInB.add(id);
      return;
    }
    // id removed — check if a same-title-key exists under a new id (rename)
    const renamedId = bByKey.get(keyOf(na.title));
    if (renamedId && !consumedInB.has(renamedId)) {
      const target = b.get(renamedId)!;
      out.push({
        id: renamedId,
        title: target.title,
        previousTitle: na.title,
        kind: "modified",
        reason: "regenerated with new id",
      });
      consumedInB.add(renamedId);
    } else {
      out.push({ id, title: na.title, kind: "removed", reason: "no matching node in current" });
    }
  });

  b.forEach((nb, id) => {
    if (consumedInB.has(id)) return;
    out.push({ id, title: nb.title, kind: "added", reason: "new branch" });
  });

  return out;
}

export interface DiffSummary {
  added: number;
  removed: number;
  modified: number;
  unchanged: number;
}

export function summariseDiff(changes: NodeChange[]): DiffSummary {
  const s: DiffSummary = { added: 0, removed: 0, modified: 0, unchanged: 0 };
  for (const c of changes) s[c.kind] += 1;
  return s;
}

/** Overlap percentage between two snapshots, by title-key intersection. */
export function overlapPercent(a: GraphNode, b: GraphNode): number {
  const A = new Set<string>();
  const B = new Set<string>();
  indexNodes(a).forEach((n) => A.add(keyOf(n.title)));
  indexNodes(b).forEach((n) => B.add(keyOf(n.title)));
  if (!A.size && !B.size) return 100;
  let inter = 0;
  A.forEach((k) => { if (B.has(k)) inter += 1; });
  const union = new Set<string>([...A, ...B]).size;
  return Math.round((inter / union) * 100);
}

/** Split compareMaps() output into a conflict subset — nodes whose title
 *  key is shared but whose children diverge significantly. Used by the
 *  Compare Maps view to flag "conflicting concepts". */
export function conflictingPairs(
  shared: { a: GraphNode; b: GraphNode }[],
): { a: GraphNode; b: GraphNode }[] {
  return shared.filter(({ a, b }) => {
    const ca = (a.children ?? []).map((c) => keyOf(c.title)).sort().join("|");
    const cb = (b.children ?? []).map((c) => keyOf(c.title)).sort().join("|");
    return ca !== cb && (a.children?.length ?? 0) > 0 && (b.children?.length ?? 0) > 0;
  });
}
