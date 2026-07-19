/**
 * Visual-type intelligence.
 *
 * Given a topic, decide the best visualization. Rule-based today; will
 * delegate to the AI Gateway once wired to the studio's generation flow.
 */
import type { VisualType } from "../types";

const KEYWORDS: Array<{ match: RegExp; type: VisualType }> = [
  { match: /\b(cycle|photosynthesis|water|krebs|carbon|nitrogen|cell cycle)\b/i, type: "cycle" },
  { match: /\b(timeline|history|revolution|war|dynasty|era|century|freedom struggle)\b/i, type: "timeline" },
  { match: /\b(algorithm|sort|search|traversal|recursion)\b/i, type: "algorithm-flow" },
  { match: /\b(compare|vs\.?|difference between|contrast)\b/i, type: "comparison-cards" },
  { match: /\b(hierarchy|organi[sz]ation|kingdom|classification|os|kernel)\b/i, type: "hierarchy" },
  { match: /\b(mind ?map|concept map|overview)\b/i, type: "mindmap" },
  { match: /\b(formula|equation|derivation)\b/i, type: "formula-sheet" },
  { match: /\b(anatomy|heart|brain|kidney|lung|liver|organ)\b/i, type: "anatomy" },
  { match: /\b(process|method|procedure|dna|protein synthesis)\b/i, type: "process" },
  { match: /\b(decision|if|else|choose|branching)\b/i, type: "decision-tree" },
  { match: /\b(cause|effect|impact|consequence)\b/i, type: "cause-effect" },
  { match: /\b(revision|summary|cheat ?sheet|one[- ]page)\b/i, type: "revision-sheet" },
];

export function pickVisualType(topic: string): VisualType {
  const t = topic.trim();
  if (!t) return "infographic-notes";
  for (const rule of KEYWORDS) if (rule.match.test(t)) return rule.type;
  return "infographic-notes";
}
