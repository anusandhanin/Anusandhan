/**
 * Mind Maps V3 — deterministic edge/relationship explanations.
 *
 * When a learner clicks an edge, we want an immediate, honest sentence
 * rather than a spinner. This module produces the sentence deterministically
 * from the edge label vocabulary; the UI can then offer "Ask Raman for more"
 * as an opt-in AI action for that one edge.
 */
import type { CrossLink, EdgeLabel } from "./types";

const TEMPLATES: Record<EdgeLabel, (a: string, b: string) => string> = {
  causes:        (a, b) => `${a} is a cause of ${b}. Study the mechanism and the direction of the arrow.`,
  "depends on":  (a, b) => `${a} depends on ${b}. Understand ${b} first — ${a} won't stick otherwise.`,
  produces:      (a, b) => `${a} produces ${b} as an outcome. Watch for the "if ${a} then ${b}" phrasing in questions.`,
  requires:      (a, b) => `${a} requires ${b}. Missing ${b} breaks the whole chain.`,
  "compared with": (a, b) => `${a} is frequently compared with ${b}. Expect "differentiate" and "distinguish" prompts.`,
  "opposite of": (a, b) => `${a} is the opposite of ${b}. Memorise them as a pair — it halves the load.`,
  "leads to":    (a, b) => `${a} leads to ${b}. This is a downstream / consequential relationship.`,
  "derived from":(a, b) => `${a} is derived from ${b}. Learn the derivation once; you'll remember both.`,
  "prerequisite for": (a, b) => `${a} is a prerequisite for ${b}. Master ${a} before attempting ${b}.`,
  "appears in PYQs with": (a, b) => `${a} appears in previous-year questions together with ${b}. High-yield pair.`,
};

export interface EdgeExplanation {
  headline: string;
  reason: string;
  examSignificance: string;
}

export function explainEdge(
  link: Pick<CrossLink, "label"> & { note?: string },
  fromTitle: string,
  toTitle: string,
): EdgeExplanation {
  const tmpl = TEMPLATES[link.label];
  const reason = tmpl(fromTitle, toTitle);
  const examSignificance = examLine(link.label, fromTitle, toTitle);
  return {
    headline: `${fromTitle} → ${toTitle}`,
    reason: link.note ? `${reason} ${link.note}` : reason,
    examSignificance,
  };
}

function examLine(label: EdgeLabel, a: string, b: string): string {
  switch (label) {
    case "appears in PYQs with":
      return `In PYQs, ${a} and ${b} are usually tested together — prepare them as a bundle.`;
    case "prerequisite for":
    case "depends on":
    case "requires":
      return `Examiners test the prerequisite chain — expect ${b} to appear as the "trap" option.`;
    case "compared with":
    case "opposite of":
      return `Comparison MCQs and 2-mark differentiation questions are common here.`;
    case "causes":
    case "leads to":
    case "produces":
      return `Cause-and-effect sequencing questions are the standard exam shape.`;
    default:
      return `Understanding the link earns you the follow-up mark in analytical questions.`;
  }
}
