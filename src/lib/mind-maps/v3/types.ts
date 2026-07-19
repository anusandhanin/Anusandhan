/**
 * Mind Maps V3 — enriched types.
 *
 * Additive metadata layered on top of the existing V2 `MindMap` / `Node`
 * shape. Everything is optional so V2 maps continue to work; V3 features
 * light up progressively as nodes get enriched.
 */

export type Confidence = "high" | "medium" | "verify";

/** Smart relationship labels for edges — the closed vocabulary the AI
 * must choose from when adding a cross-link. */
export const EDGE_LABELS = [
  "causes",
  "depends on",
  "produces",
  "requires",
  "compared with",
  "opposite of",
  "leads to",
  "derived from",
  "prerequisite for",
  "appears in PYQs with",
] as const;
export type EdgeLabel = (typeof EDGE_LABELS)[number];

/** Learning heatmap tier — derived from the learner's own history. */
export type MasteryTier = "mastered" | "review" | "weak" | "forgotten" | "unseen";

/** Personal-layer badges shown on a node. */
export type NodeBadge =
  | "frequently-incorrect"
  | "strong-area"
  | "needs-revision"
  | "favourite"
  | "recently-studied"
  | "high-pyq-weight";

/** Where a piece of knowledge came from. Multiple sources allowed. */
export type NodeSource =
  | { kind: "textbook"; title: string; section?: string }
  | { kind: "pdf"; documentId: string; page?: number; title?: string }
  | { kind: "notes"; noteId: string; title?: string }
  | { kind: "raman"; prompt?: string }
  | { kind: "web"; url: string; title?: string };

/** Per-node revision timeline (all timestamps are ms since epoch). */
export interface NodeMemory {
  createdAt: number;
  lastOpenedAt?: number;
  lastRevisedAt?: number;
  masteryTier?: MasteryTier;
  /** -1..1 — recent trend in accuracy for concepts linked to this node. */
  masteryTrend?: number;
  /** ms since epoch of the next SM-2 due date, if scheduled. */
  reviewDueAt?: number;
  /** Times this node has been opened. */
  opens?: number;
}

/** V3 metadata bag attached to a mind-map node.
 *  Store on the existing V2 node as `node.v3` (or on a parallel map keyed
 *  by node id) — never mutate the V2 shape in place. */
export interface NodeMeta {
  confidence?: Confidence;
  sources?: NodeSource[];
  badges?: NodeBadge[];
  memory?: NodeMemory;
  /** Free-form tag such as "Formula", "Mnemonic", "Mistake", "PYQ",
   * "Revise" — matches the prefixes enforced by the AI prompt. */
  tag?: "Formula" | "Mnemonic" | "Mistake" | "PYQ" | "Revise" | null;
  /** True when the node was added by an AI co-pilot action, not the
   * initial generation. */
  aiAdded?: boolean;
  /** Which co-pilot intent produced this node, if any. */
  aiIntent?: CopilotIntent;
}

/** A cross-link edge (not part of the parent → child tree). */
export interface CrossLink {
  from: string;
  to: string;
  label: EdgeLabel;
  /** Optional short note the AI attached to the relationship. */
  note?: string;
  confidence?: Confidence;
  createdAt: number;
}

/** Snapshot in the map's time-machine history. */
export interface MapVersion {
  id: string;
  createdAt: number;
  label: string;
  /** Serialised map payload for restore/replay. */
  snapshot: unknown;
}

/** Difficulty tier for the Regenerate-at-level slider. */
export type DifficultyTier =
  | "class-8" | "class-10" | "jee" | "neet"
  | "engineering" | "upsc" | "postgraduate";

export const DIFFICULTY_TIERS: { id: DifficultyTier; label: string }[] = [
  { id: "class-8",       label: "Class 8" },
  { id: "class-10",      label: "Class 10" },
  { id: "jee",           label: "JEE" },
  { id: "neet",          label: "NEET" },
  { id: "engineering",   label: "Engineering" },
  { id: "upsc",          label: "UPSC" },
  { id: "postgraduate",  label: "Postgraduate" },
];

/** Co-pilot actions the floating dock can trigger on a node. */
export const COPILOT_INTENTS = [
  "expand", "simplify", "examples", "pyqs", "formulas", "mnemonics",
  "real-world", "to-beginner", "to-advanced", "interview", "prune",
] as const;
export type CopilotIntent = (typeof COPILOT_INTENTS)[number];

export const COPILOT_LABELS: Record<CopilotIntent, string> = {
  expand:       "Expand this branch",
  simplify:     "Simplify this concept",
  examples:     "Add examples",
  pyqs:         "Add PYQs",
  formulas:     "Add formulas",
  mnemonics:    "Add mnemonics",
  "real-world": "Add real-world uses",
  "to-beginner": "Convert to beginner",
  "to-advanced": "Convert to advanced",
  interview:    "Add interview questions",
  prune:        "Prune unnecessary branches",
};
