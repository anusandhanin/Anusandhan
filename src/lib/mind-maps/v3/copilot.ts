/**
 * Mind Maps V3 — Co-Pilot contract.
 *
 * The floating co-pilot dock (see `components/mind-maps/v3/copilot-dock`)
 * dispatches `CopilotRequest` objects to this module. Each request
 * targets ONE node or ONE branch — the whole map is never regenerated.
 *
 * The actual server call goes through the existing `generateMindMap`
 * server function (see `src/lib/ai.functions`). This file only owns the
 * request shape, the prompt fragments, and a lightweight result adapter
 * so V2 nodes can merge cleanly without a schema migration.
 */
import type {
  Confidence, CopilotIntent, DifficultyTier, EdgeLabel, NodeMeta,
} from "./types";

/** What the dock sends to the server when the learner picks an intent. */
export interface CopilotRequest {
  intent: CopilotIntent;
  nodeId: string;
  nodeTitle: string;
  ancestorTitles: string[];      // root → node ancestors (inclusive)
  level?: DifficultyTier;        // for to-beginner / to-advanced
  examContext?: string;          // "UPSC GS-II", "JEE Advanced Physics"
  language?: string;             // default: "English"
}

/** Server response — a small subtree to graft under the target node. */
export interface CopilotBranch {
  children: Array<{
    title: string;
    tag?: NodeMeta["tag"];
    confidence?: Confidence;
    children?: CopilotBranch["children"];
  }>;
  /** Optional cross-links to add to the top-level graph. */
  crossLinks?: Array<{ toTitle: string; label: EdgeLabel; note?: string }>;
  /** Optional gap-detection notes: things Raman thinks are missing. */
  gaps?: string[];
}

/** Prompt fragment for a given intent. Kept short and directive — the
 *  parent V3 mindmap system prompt already enforces node-quality rules. */
export const COPILOT_PROMPT: Record<CopilotIntent, string> = {
  expand:
    "Expand this branch with 3–6 additional child concepts. Stay strictly under this branch. Do not duplicate existing children.",
  simplify:
    "Rewrite the children of this branch in the simplest possible terms. Keep 2–4 essentials. Prefer intuition over jargon.",
  examples:
    "Add 3 concrete, exam-relevant examples as children of this node. One per node, 2–5 words each.",
  pyqs:
    "Add up to 5 PYQ hotspots as children, each prefixed 'PYQ:'. Include year + board when known.",
  formulas:
    "Add the essential formulas beneath this node. Each formula as its own child prefixed 'Formula:'. Include SI units.",
  mnemonics:
    "Add ONE genuinely useful mnemonic child prefixed 'Mnemonic:'. If none adds value, return an empty children array.",
  "real-world":
    "Add 3 real-world applications as children — one per node, 2–5 words, India-first where relevant.",
  "to-beginner":
    "Regenerate this branch for a school-level learner. Use plain vocabulary. Reduce depth. Keep the same root.",
  "to-advanced":
    "Regenerate this branch for an advanced learner. Add rigour, edge cases, and prerequisites. Keep the same root.",
  interview:
    "Add 3–5 interview-style questions as children prefixed 'Ask:'. Focus on reasoning, not trivia.",
  prune:
    "Return a children array containing only the essential nodes. Remove filler, duplicates, and paragraph-like nodes. Preserve any node the learner has interacted with (marked in ancestors).",
};

/** Difficulty-slider label the dock shows next to the level control. */
export const DIFFICULTY_HINT: Record<DifficultyTier, string> = {
  "class-8":       "Foundational, everyday examples",
  "class-10":      "Board-ready, exam framing",
  "jee":           "JEE Advanced rigour, edge cases",
  "neet":          "NEET biology-first framing",
  "engineering":   "Undergraduate depth, applied",
  "upsc":          "UPSC mains framing, current affairs hooks",
  "postgraduate":  "Research depth, open problems",
};

/** Build the user-visible instruction the dock sends to Raman. */
export function buildCopilotInstruction(req: CopilotRequest): string {
  const path = req.ancestorTitles.join(" → ");
  const level = req.level ? ` Target level: ${req.level}.` : "";
  const exam  = req.examContext ? ` Exam context: ${req.examContext}.` : "";
  return [
    `Node path: ${path}.`,
    `Target node: "${req.nodeTitle}".`,
    COPILOT_PROMPT[req.intent],
    "Return JSON only:",
    `{"children":[{"title":"…","tag":"Formula|Mnemonic|Mistake|PYQ|Revise|null","confidence":"high|medium|verify","children":[]}], "crossLinks":[{"toTitle":"…","label":"causes|depends on|produces|requires|compared with|opposite of|leads to|derived from|prerequisite for|appears in PYQs with","note":"…"}], "gaps":["…"]}`,
    level + exam,
  ].join(" ");
}

/** Voice-navigation intent parsing.
 *
 *  Accepts a raw utterance like "expand this" or "zoom to thermodynamics"
 *  and returns a normalised command the canvas can dispatch. Pure — no
 *  Web Speech API concerns live here; the component owns the mic. */
export type VoiceCommand =
  | { kind: "copilot"; intent: CopilotIntent }
  | { kind: "hide";   tag: NonNullable<NodeMeta["tag"]> }
  | { kind: "show";   tag: NonNullable<NodeMeta["tag"]> }
  | { kind: "zoom";   target: string }
  | { kind: "explain" }
  | { kind: "unknown"; raw: string };

export function parseVoice(utteranceRaw: string): VoiceCommand {
  const u = utteranceRaw.trim().toLowerCase();
  if (!u) return { kind: "unknown", raw: utteranceRaw };

  if (/\bexpand\b/.test(u))                     return { kind: "copilot", intent: "expand" };
  if (/\bsimplif/.test(u))                      return { kind: "copilot", intent: "simplify" };
  if (/\b(example|examples)\b/.test(u))         return { kind: "copilot", intent: "examples" };
  if (/\bpyq/.test(u))                          return { kind: "copilot", intent: "pyqs" };
  if (/\bformula/.test(u))                      return { kind: "copilot", intent: "formulas" };
  if (/\bmnemonic/.test(u))                     return { kind: "copilot", intent: "mnemonics" };
  if (/\binterview/.test(u))                    return { kind: "copilot", intent: "interview" };
  if (/\bprune|remove\b/.test(u))               return { kind: "copilot", intent: "prune" };
  if (/\bexplain\b/.test(u))                    return { kind: "explain" };

  const hide = u.match(/^hide\s+(formulas?|mnemonics?|mistakes?|pyqs?|revise)\b/);
  if (hide) return { kind: "hide", tag: normaliseTag(hide[1]) };
  const show = u.match(/^show\s+(formulas?|mnemonics?|mistakes?|pyqs?|revise)\b/);
  if (show) return { kind: "show", tag: normaliseTag(show[1]) };

  const zoom = u.match(/(?:zoom\s+to|go\s+to|show\s+me)\s+(.+)$/);
  if (zoom) return { kind: "zoom", target: zoom[1].trim() };

  return { kind: "unknown", raw: utteranceRaw };
}

function normaliseTag(x: string): NonNullable<NodeMeta["tag"]> {
  if (/formul/.test(x)) return "Formula";
  if (/mnemon/.test(x)) return "Mnemonic";
  if (/mistak/.test(x)) return "Mistake";
  if (/pyq/.test(x))    return "PYQ";
  return "Revise";
}
