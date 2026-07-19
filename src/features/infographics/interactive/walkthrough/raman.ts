/**
 * Interactive Raman walkthrough — thin descriptor over the base Raman
 * action catalog. Each action carries the ACTIVE NODE as grounding so
 * responses are anchored to whatever the student clicked.
 */

import { buildRamanContext } from "../../ai/raman-context";
import type { InfographicArtifact } from "../../learning/artifact";
import type { InteractiveNode } from "../types";

export type WalkthroughAction =
  | "walk-through"
  | "explain-beginner"
  | "explain-exam"
  | "real-world-example"
  | "why-important"
  | "follow-up";

export interface WalkthroughInvocation {
  action: WalkthroughAction;
  artifactId: string;
  nodeId?: string;
  prompt: string;
}

export function buildInvocation(
  action: WalkthroughAction,
  artifact: InfographicArtifact,
  node?: InteractiveNode,
): WalkthroughInvocation {
  const ctx = buildRamanContext(artifact);
  const focus = node ? ` Focus on node "${node.label}"${node.detail ? `: ${node.detail}` : ""}.` : "";
  const base = `Infographic: "${ctx.title}" (${ctx.visualType}). Subject: ${ctx.subject ?? "-"}, ` +
    `Chapter: ${ctx.chapter ?? "-"}, Exam: ${ctx.exam ?? "-"}.${focus}`;
  const promptMap: Record<WalkthroughAction, string> = {
    "walk-through": `${base}\n\nWalk me through this step by step.`,
    "explain-beginner": `${base}\n\nExplain like I'm a complete beginner.`,
    "explain-exam": `${base}\n\nExplain in language suited to ${ctx.exam ?? "competitive exam"} preparation.`,
    "real-world-example": `${base}\n\nGive 2-3 concrete real-world examples.`,
    "why-important": `${base}\n\nWhy is this concept important? How is it tested?`,
    "follow-up": `${base}\n\nAsk me a follow-up question to check understanding.`,
  };
  return {
    action,
    artifactId: artifact.id,
    nodeId: node?.id,
    prompt: promptMap[action],
  };
}
