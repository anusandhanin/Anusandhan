/**
 * Guided walkthrough — deterministic step planner for Learn / Teach modes.
 * Turns the node graph into an ordered script with narration slots that
 * Raman (or eventually TTS) can fill.
 */

import type { InteractiveNode } from "../types";

export interface WalkthroughStep {
  index: number;
  nodeId: string;
  title: string;
  narration: string;
  actions: Array<"reveal" | "expand" | "highlight" | "ask-question">;
}

export interface WalkthroughPlan {
  steps: WalkthroughStep[];
  totalMs: number;
}

export interface WalkthroughOptions {
  msPerStep?: number;
  includeQuestions?: boolean;
}

export function planWalkthrough(
  nodes: InteractiveNode[],
  opts: WalkthroughOptions = {},
): WalkthroughPlan {
  const msPerStep = opts.msPerStep ?? 5000;
  const sorted = [...nodes].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const steps: WalkthroughStep[] = sorted.map((n, i) => ({
    index: i,
    nodeId: n.id,
    title: n.label,
    narration: n.detail ?? `Focus on ${n.label}.`,
    actions: [
      "reveal",
      "highlight",
      ...(n.children?.length ? ["expand" as const] : []),
      ...(opts.includeQuestions ? ["ask-question" as const] : []),
    ],
  }));
  return { steps, totalMs: steps.length * msPerStep };
}

export function stepAt(plan: WalkthroughPlan, index: number): WalkthroughStep | null {
  return plan.steps[index] ?? null;
}
