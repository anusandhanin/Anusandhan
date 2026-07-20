/**
 * Mind Maps V4 — Bulk AI actions.
 *
 * Declarative registry of AI transformations that operate only on the
 * current multi-selection. The runner is intentionally pluggable — the
 * route wires a real streaming function; this file stays UI-agnostic.
 */

export type BulkIntent =
  | "expand"
  | "simplify"
  | "formulas"
  | "examples"
  | "misconceptions"
  | "pyqs"
  | "summarize"
  | "regenerate";

export interface BulkAction {
  id: BulkIntent;
  label: string;
  description: string;
  icon: string;
  destructive?: boolean;
  /** Minimum selection size (default 1). */
  min?: number;
  /** Optional max — some actions like summarize prefer many nodes. */
  suggestedMin?: number;
}

export const BULK_ACTIONS: BulkAction[] = [
  {
    id: "expand",
    label: "Expand all",
    description: "Add children under every selected node",
    icon: "Sparkles",
  },
  {
    id: "simplify",
    label: "Simplify",
    description: "Rewrite selected nodes in plainer language",
    icon: "Wand2",
  },
  {
    id: "formulas",
    label: "Generate formulas",
    description: "Attach key formulas as child nodes",
    icon: "Sigma",
  },
  {
    id: "examples",
    label: "Generate examples",
    description: "Add real-world examples under each node",
    icon: "Lightbulb",
  },
  {
    id: "misconceptions",
    label: "Find misconceptions",
    description: "Surface common mistakes for each concept",
    icon: "AlertTriangle",
  },
  {
    id: "pyqs",
    label: "Generate PYQs",
    description: "Attach previous-year questions",
    icon: "History",
  },
  {
    id: "summarize",
    label: "Summarize selection",
    description: "Produce a single summary node for the group",
    icon: "FileText",
    suggestedMin: 3,
  },
  {
    id: "regenerate",
    label: "Regenerate selected",
    description: "Rebuild only the selected subtrees",
    icon: "RefreshCw",
    destructive: true,
  },
];

export interface BulkRunInput {
  intent: BulkIntent;
  nodeIds: string[];
  mapId: string;
}

export interface BulkRunResult {
  intent: BulkIntent;
  changedIds: string[];
  addedIds: string[];
  removedIds: string[];
  message: string;
}

export type BulkRunner = (
  input: BulkRunInput,
  signal?: AbortSignal,
) => Promise<BulkRunResult>;

/** Reference runner used in tests and Storybook — no network. */
export const noopBulkRunner: BulkRunner = async ({ intent, nodeIds }) => ({
  intent,
  changedIds: nodeIds,
  addedIds: [],
  removedIds: [],
  message: `Would run "${intent}" on ${nodeIds.length} node${nodeIds.length === 1 ? "" : "s"}`,
});
