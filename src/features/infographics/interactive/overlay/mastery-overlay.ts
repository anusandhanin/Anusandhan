/**
 * Mastery overlay + mistake intelligence + PYQ heatmap.
 * Pure classifiers over precomputed per-concept stats.
 */

import type { InteractiveNode } from "../types";

export type MasteryTier = "critical" | "weak" | "revise" | "mastered";

export interface ConceptStats {
  conceptId: string;
  mastery: number;      // 0..1
  quizAccuracy?: number;
  timesForgotten?: number;
  confusedWith?: string[];
  pyqFrequency?: number; // 0..1
}

export function tierFor(score: number): MasteryTier {
  if (score >= 0.85) return "mastered";
  if (score >= 0.6) return "revise";
  if (score >= 0.35) return "weak";
  return "critical";
}

export const TIER_COLOR: Record<MasteryTier, string> = {
  mastered: "hsl(var(--success, 142 71% 45%))",
  revise: "hsl(var(--warning, 43 96% 56%))",
  weak: "hsl(var(--orange, 25 95% 53%))",
  critical: "hsl(var(--destructive))",
};

export interface NodeOverlay {
  nodeId: string;
  tier: MasteryTier;
  warnings: string[];
  heat: 0 | 1 | 2 | 3 | 4 | 5;
}

export function computeOverlay(node: InteractiveNode, stats: ConceptStats[]): NodeOverlay {
  const relevant = stats.filter((s) => node.conceptIds?.includes(s.conceptId));
  const mastery = relevant.length
    ? relevant.reduce((a, s) => a + s.mastery, 0) / relevant.length
    : 0.5;

  const warnings: string[] = [];
  for (const s of relevant) {
    if ((s.timesForgotten ?? 0) >= 3) warnings.push(`Students often forget ${s.conceptId} here.`);
    if (s.confusedWith?.length) warnings.push(`Frequently confused with ${s.confusedWith.join(", ")}.`);
    if ((s.quizAccuracy ?? 1) < 0.4) warnings.push(`Common exam trap on ${s.conceptId}.`);
  }

  const freq = relevant.length
    ? relevant.reduce((a, s) => a + (s.pyqFrequency ?? 0), 0) / relevant.length
    : 0;
  const heat = Math.round(freq * 5) as NodeOverlay["heat"];

  return { nodeId: node.id, tier: tierFor(mastery), warnings, heat };
}

export function overlayAll(nodes: InteractiveNode[], stats: ConceptStats[]): NodeOverlay[] {
  return nodes.map((n) => computeOverlay(n, stats));
}
