/**
 * Visual Intelligence engine.
 *
 * Given a topic (and optional subject), recommend the best visualization
 * with a confidence score, a plain-language reason, and alternatives.
 *
 * Rule-based today; the same signature can be delegated to the AI Gateway
 * once wired to the studio's generation flow — callers won't change.
 */
import type { VisualType } from "../types";

export interface VisualRecommendation {
  visual: VisualType;
  confidence: number; // 0..1
  reason: string;
  alternatives: VisualType[];
}

type Rule = {
  match: RegExp;
  visual: VisualType;
  reason: string;
  alternatives: VisualType[];
  weight?: number;
};

const RULES: Rule[] = [
  {
    match: /\b(life ?cycle|photosynthesis|water cycle|krebs|carbon cycle|nitrogen cycle|cell cycle|menstrual|rock cycle)\b/i,
    visual: "cycle",
    reason: "This topic is a repeating cycle — a cycle diagram shows how each stage feeds the next.",
    alternatives: ["process", "flowchart"],
  },
  {
    match: /\b(timeline|history|revolution|war|dynasty|era|century|freedom struggle|independence|mughal|british raj|indus|renaissance)\b/i,
    visual: "timeline",
    reason: "History and events are best remembered along a timeline — dates anchor the story.",
    alternatives: ["cause-effect", "cheatsheet"],
  },
  {
    match: /\b(sort(ing)?|search(ing)?|algorithm|recursion|traversal|bfs|dfs|dijkstra|scheduling|cpu scheduling)\b/i,
    visual: "algorithm-flow",
    reason: "Algorithms map naturally to a step-by-step flow with decisions and loops.",
    alternatives: ["flowchart", "decision-tree"],
  },
  {
    match: /\b(vs\.?|versus|difference between|compare|comparison|contrast)\b/i,
    visual: "comparison-cards",
    reason: "You're comparing two or more things — side-by-side cards make the differences obvious.",
    alternatives: ["comparison-table", "matrix"],
  },
  {
    match: /\b(hierarchy|organi[sz]ation|kingdom|classification|taxonomy|os|kernel|company structure|government structure)\b/i,
    visual: "hierarchy",
    reason: "This is an organized structure with parents and children — a hierarchy shows the levels.",
    alternatives: ["tree", "concept-network"],
  },
  {
    match: /\b(mind ?map|concept map|overview|big picture|introduction to)\b/i,
    visual: "mindmap",
    reason: "For an overview with many related ideas, a mind map keeps everything on one page.",
    alternatives: ["concept-network", "hierarchy"],
  },
  {
    match: /\b(formula|equation|derivation|theorem|identity|trigonometric|integration)\b/i,
    visual: "formula-sheet",
    reason: "Formula-heavy topics need a dense, scannable formula sheet for last-minute revision.",
    alternatives: ["cheatsheet", "revision-sheet"],
  },
  {
    match: /\b(anatomy|heart|brain|kidney|lung|liver|organ|cell structure|neuron|eye)\b/i,
    visual: "anatomy",
    reason: "For biological structures, a labelled anatomy diagram beats any list of names.",
    alternatives: ["process", "hierarchy"],
  },
  {
    match: /\b(dna|protein synthesis|mitosis|meiosis|process|method|procedure|manufacturing|workflow)\b/i,
    visual: "process",
    reason: "Sequential steps become obvious in a process diagram with clear arrows.",
    alternatives: ["flowchart", "cycle"],
  },
  {
    match: /\b(decision|if|else|choose|branching|when to use|selection)\b/i,
    visual: "decision-tree",
    reason: "Decisions with branches are hardest to memorize — a decision tree makes the logic visible.",
    alternatives: ["flowchart", "algorithm-flow"],
  },
  {
    match: /\b(cause|effect|impact|consequence|reason|factor|fishbone|why)\b/i,
    visual: "cause-effect",
    reason: "Cause-and-effect topics need to show how many factors lead to one outcome.",
    alternatives: ["mindmap", "concept-network"],
  },
  {
    match: /\b(revision|summary|quick recap|last minute|one[- ]shot)\b/i,
    visual: "revision-sheet",
    reason: "For revision, a dense one-page revision sheet is the format that actually gets used.",
    alternatives: ["cheatsheet", "flash-summary"],
  },
  {
    match: /\b(cheat ?sheet|shortcuts|quick reference|reference card)\b/i,
    visual: "cheatsheet",
    reason: "A cheat sheet packs everything you need at a glance during practice.",
    alternatives: ["formula-sheet", "revision-sheet"],
  },
  {
    match: /\b(network|architecture|osi|tcp|topology|distributed|client server)\b/i,
    visual: "concept-network",
    reason: "Architectures show components and how they connect — a network diagram fits.",
    alternatives: ["hierarchy", "flowchart"],
  },
  {
    match: /\b(pyramid|maslow|hierarchy of needs|food chain)\b/i,
    visual: "pyramid",
    reason: "This is a layered hierarchy — a pyramid conveys the size and order of each layer.",
    alternatives: ["hierarchy", "tree"],
  },
];

const DEFAULT: VisualRecommendation = {
  visual: "infographic-notes",
  confidence: 0.45,
  reason: "No strong pattern detected — one-page infographic notes work well for a general overview.",
  alternatives: ["mindmap", "revision-sheet", "cheatsheet"],
};

export function recommendVisual(topic: string, subject?: string): VisualRecommendation {
  const t = `${topic} ${subject ?? ""}`.trim();
  if (!t) return DEFAULT;

  for (const rule of RULES) {
    if (rule.match.test(t)) {
      return {
        visual: rule.visual,
        confidence: Math.min(0.95, 0.7 + (rule.weight ?? 0.1)),
        reason: rule.reason,
        alternatives: rule.alternatives,
      };
    }
  }
  return DEFAULT;
}

/** Smart palette/orientation defaults inferred from the topic. */
export interface SmartDefaults {
  palette?: string;
  orientation?: "portrait" | "landscape";
  paper?: string;
}
export function smartDefaultsForTopic(topic: string, subject?: string): SmartDefaults {
  const t = `${topic} ${subject ?? ""}`.toLowerCase();
  if (/\b(history|mughal|revolution|dynasty|freedom|independence)\b/.test(t))
    return { palette: "warm-paper", orientation: "portrait", paper: "A4" };
  if (/\b(engineering|cpu|scheduling|os|kernel|network|algorithm)\b/.test(t))
    return { palette: "engineering", orientation: "landscape", paper: "A4" };
  if (/\b(biology|cell|dna|anatomy|heart|brain|neuron|medical)\b/.test(t))
    return { palette: "medical", orientation: "portrait", paper: "A4" };
  if (/\b(physics|chemistry|math|formula|equation)\b/.test(t))
    return { palette: "ocean", orientation: "portrait", paper: "A4" };
  if (/\b(economy|market|trade|finance|gdp)\b/.test(t))
    return { palette: "sunset", orientation: "portrait", paper: "A4" };
  return { palette: "ocean", orientation: "portrait", paper: "A4" };
}
