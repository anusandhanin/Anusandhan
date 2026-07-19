/**
 * Compare Mode — pure diff between two node graphs. UI handles layout /
 * synchronized scroll.
 */

import type { InteractiveNode } from "../types";

export interface NodeDiffEntry {
  kind: "only-left" | "only-right" | "common" | "changed";
  left?: InteractiveNode;
  right?: InteractiveNode;
  score?: number; // similarity 0..1 for "changed"
}

function keyOf(n: InteractiveNode): string {
  return `${n.kind}:${n.label.toLowerCase().trim()}`;
}

function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const setA = new Set(a.toLowerCase().split(/\s+/));
  const setB = new Set(b.toLowerCase().split(/\s+/));
  let hit = 0;
  for (const t of setA) if (setB.has(t)) hit++;
  return hit / Math.max(setA.size, setB.size);
}

export function diffGraphs(
  left: InteractiveNode[],
  right: InteractiveNode[],
): NodeDiffEntry[] {
  const rightByKey = new Map(right.map((n) => [keyOf(n), n]));
  const seen = new Set<string>();
  const out: NodeDiffEntry[] = [];
  for (const l of left) {
    const k = keyOf(l);
    const r = rightByKey.get(k);
    if (!r) { out.push({ kind: "only-left", left: l }); continue; }
    seen.add(k);
    const s = similarity(l.detail ?? "", r.detail ?? "");
    out.push(s > 0.85
      ? { kind: "common", left: l, right: r, score: s }
      : { kind: "changed", left: l, right: r, score: s });
  }
  for (const r of right) if (!seen.has(keyOf(r))) out.push({ kind: "only-right", right: r });
  return out;
}

export function mergeCommon(entries: NodeDiffEntry[]): InteractiveNode[] {
  return entries
    .filter((e) => e.kind === "common" && e.left)
    .map((e) => e.left!) as InteractiveNode[];
}
