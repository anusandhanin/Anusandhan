/**
 * Mind Maps V4 — Smart recommendation chips.
 *
 * After every significant edit, Raman surfaces up to 5 dismissible chips
 * suggesting the next best action. This module is deterministic and
 * side-effect free — the AI-backed variant simply replaces `suggest()`.
 */

import type { NodeMeta } from "../v3/types";

export type SuggestionKind =
  | "related-concept"
  | "missing-prereq"
  | "important-formula"
  | "frequently-tested"
  | "recent-pyq"
  | "next-map";

export interface Suggestion {
  id: string;
  kind: SuggestionKind;
  label: string;
  reason: string;
  actionHref?: string;
  weight: number;
}

export interface SuggestionInput {
  mapId: string;
  changedNodeId?: string;
  nodeLabels: Record<string, string>;
  metaByNode: Record<string, NodeMeta | undefined>;
  crossLinks: { from: string; to: string; label: string }[];
}

const KIND_COPY: Record<SuggestionKind, string> = {
  "related-concept": "Related concept",
  "missing-prereq": "Missing prerequisite",
  "important-formula": "Add a key formula",
  "frequently-tested": "Frequently tested",
  "recent-pyq": "Recent PYQ",
  "next-map": "Recommended next map",
};

export function suggest(input: SuggestionInput): Suggestion[] {
  const suggestions: Suggestion[] = [];
  const push = (s: Omit<Suggestion, "id">) =>
    suggestions.push({ ...s, id: `${s.kind}:${suggestions.length}` });

  const changedLabel = input.changedNodeId
    ? input.nodeLabels[input.changedNodeId]
    : undefined;

  if (changedLabel) {
    push({
      kind: "related-concept",
      label: `Explore related to "${changedLabel}"`,
      reason: KIND_COPY["related-concept"],
      weight: 0.8,
    });
  }

  // Missing prereqs — any weak node whose parents are also weak
  const weakIds = Object.entries(input.metaByNode)
    .filter(([, m]) => m?.memory?.masteryTier === "weak" || m?.memory?.masteryTier === "forgotten")
    .map(([id]) => id);
  if (weakIds.length > 0) {
    push({
      kind: "missing-prereq",
      label: `Review ${weakIds.length} weak concept${weakIds.length === 1 ? "" : "s"} first`,
      reason: KIND_COPY["missing-prereq"],
      actionHref: `/learning/revision?from=map:${input.mapId}`,
      weight: 0.95,
    });
  }

  const pyqNodes = Object.entries(input.metaByNode).filter(([, m]) =>
    m?.badges?.includes("high-pyq-weight"),
  );
  if (pyqNodes.length > 0) {
    push({
      kind: "frequently-tested",
      label: `${pyqNodes.length} frequently tested topic${pyqNodes.length === 1 ? "" : "s"} in this map`,
      reason: KIND_COPY["frequently-tested"],
      actionHref: `/pyqs?from=map:${input.mapId}`,
      weight: 0.85,
    });
  }

  if (changedLabel) {
    push({
      kind: "important-formula",
      label: `Add formulas under "${changedLabel}"`,
      reason: KIND_COPY["important-formula"],
      weight: 0.55,
    });
  }

  push({
    kind: "next-map",
    label: "Continue with a linked topic",
    reason: KIND_COPY["next-map"],
    weight: 0.4,
  });

  return suggestions.sort((a, b) => b.weight - a.weight).slice(0, 5);
}
