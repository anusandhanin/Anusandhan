/**
 * Clickable knowledge graph — side-panel payload builder.
 * Aggregates every fact the UI needs to render on node click.
 */

import type { InfographicArtifact, LearningResourceRef } from "../../learning/artifact";
import type { InteractiveNode } from "../types";

export interface NodeGraphView {
  node: InteractiveNode;
  definition?: string;
  prerequisites: string[];
  related: string[];
  linkedNotes: LearningResourceRef[];
  linkedFlashcards: LearningResourceRef[];
  linkedQuizzes: LearningResourceRef[];
  linkedPYQs: LearningResourceRef[];
  readerSections: LearningResourceRef[];
}

export function buildNodeGraphView(
  node: InteractiveNode,
  artifact: InfographicArtifact,
): NodeGraphView {
  const byKind = (kind: LearningResourceRef["kind"]) =>
    artifact.linkedResources.filter((r) => r.kind === kind);

  return {
    node,
    definition: node.detail,
    prerequisites: node.meta?.prerequisites ?? [],
    related: artifact.knowledgeNodes
      .filter((n) => n.role === "related")
      .map((n) => n.label),
    linkedNotes: byKind("note"),
    linkedFlashcards: byKind("flashcard-deck"),
    linkedQuizzes: byKind("quiz"),
    linkedPYQs: byKind("pyq"),
    readerSections: byKind("reader-section"),
  };
}
