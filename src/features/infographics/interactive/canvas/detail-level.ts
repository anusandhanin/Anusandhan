/**
 * Adaptive detail — rewrites label/detail for the current level without
 * regenerating the whole infographic. The default transform is heuristic;
 * plug in an AI transformer via `registerDetailTransformer` for higher fidelity.
 */

import type { DetailLevel, InteractiveNode } from "../types";

export interface DetailTransformInput {
  node: InteractiveNode;
  level: DetailLevel;
  exam?: string;
  language?: string;
}

export interface DetailTransformer {
  transform(input: DetailTransformInput): { label: string; detail?: string };
}

const wordBudget: Record<DetailLevel, number> = {
  beginner: 18,
  school: 32,
  undergraduate: 60,
  competitive: 90,
  expert: 140,
};

export const heuristicTransformer: DetailTransformer = {
  transform({ node, level }) {
    const detail = node.detail ?? "";
    const words = detail.split(/\s+/);
    const budget = wordBudget[level];
    const clipped = words.length > budget ? words.slice(0, budget).join(" ") + "…" : detail;
    return { label: node.label, detail: clipped };
  },
};

let activeTransformer: DetailTransformer = heuristicTransformer;

export function registerDetailTransformer(t: DetailTransformer): void {
  activeTransformer = t;
}

export function applyDetailLevel(
  nodes: InteractiveNode[],
  level: DetailLevel,
  ctx: Partial<Pick<DetailTransformInput, "exam" | "language">> = {},
): InteractiveNode[] {
  return nodes.map((n) => {
    const out = activeTransformer.transform({ node: n, level, ...ctx });
    return { ...n, label: out.label, detail: out.detail };
  });
}
