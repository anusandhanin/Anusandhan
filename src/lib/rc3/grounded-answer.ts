/**
 * RC3 Grounded Answer envelope — enforces the preferred Raman
 * response structure and honest uncertainty.
 */

import type { Evidence, GroundedAnswer } from "./types";

export interface GroundedAnswerInput {
  answer: string;
  explanation?: string;
  evidence?: Evidence[];
  relatedConcepts?: string[];
  nextStep?: GroundedAnswer["nextStep"];
  /** Model-reported or estimated 0..1 uncertainty. */
  uncertainty?: number;
}

const HEDGE_THRESHOLD = 0.35;

/** Wraps a raw model reply into an evidence-forward envelope. */
export function buildGroundedAnswer(input: GroundedAnswerInput): GroundedAnswer {
  const evidence = input.evidence ?? [];
  const uncertainty = clamp01(input.uncertainty ?? uncertaintyFromEvidence(evidence));
  const hedged = uncertainty >= HEDGE_THRESHOLD;
  const explanation = input.explanation?.trim().length
    ? input.explanation
    : hedged
      ? "This answer is offered with caution; supporting evidence is limited."
      : "";
  return {
    answer: input.answer.trim(),
    explanation,
    evidence,
    relatedConcepts: input.relatedConcepts ?? [],
    nextStep: input.nextStep,
    uncertainty,
    hedged,
    updatedAt: new Date().toISOString(),
  };
}

function uncertaintyFromEvidence(list: Evidence[]): number {
  if (!list.length) return 0.7;
  const totalWeight = list.reduce((a, e) => a + e.weight, 0);
  const avg = totalWeight / list.length;
  return clamp01(1 - avg);
}

function clamp01(n: number) { return Math.max(0, Math.min(1, n)); }

/** Format the answer for a message bubble in Raman's preferred structure. */
export function formatGroundedAnswer(a: GroundedAnswer): string {
  const parts: string[] = [];
  parts.push(a.answer);
  if (a.explanation) parts.push(`\n\n**Why:** ${a.explanation}`);
  if (a.evidence.length) {
    parts.push("\n\n**Evidence:**");
    for (const e of a.evidence.slice(0, 5)) {
      parts.push(`- ${e.kind}: ${e.ref}${e.snippet ? ` — “${e.snippet}”` : ""}`);
    }
  }
  if (a.relatedConcepts.length) {
    parts.push(`\n\n**Related:** ${a.relatedConcepts.slice(0, 5).join(", ")}`);
  }
  if (a.nextStep) {
    parts.push(`\n\n**Next step:** ${a.nextStep.title}`);
  }
  if (a.hedged) {
    parts.push(`\n\n_Confidence is limited (uncertainty ${(a.uncertainty * 100).toFixed(0)}%). Verify before relying on this._`);
  }
  return parts.join("");
}
