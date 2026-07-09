/**
 * Reader Context Expander.
 *
 * Uses the existing Knowledge Graph (when an expander is injected) to
 * pull prerequisites, related concepts, parent/child topics and
 * frequently-confused concepts around the currently-selected concepts.
 *
 * No traversal is duplicated here — we accept a caller-supplied
 * `KGExpander` function whose default fallback simply echoes the concepts
 * that the Reader already surfaced in its `ReaderContext`.
 */

import type { ReaderContext, ReaderConceptRef } from "@/lib/reader-ai/reader-ai-types";

export type KGExpansion = {
  prerequisites: ReaderConceptRef[];
  related: ReaderConceptRef[];
  parents: ReaderConceptRef[];
  children: ReaderConceptRef[];
  confused_with: ReaderConceptRef[];
  exam_relevance: number;
  revision_priority: number;
};

export type KGExpander = (concepts: ReaderConceptRef[]) => Promise<KGExpansion> | KGExpansion;

let expander: KGExpander | null = null;

export function configureReaderKGExpander(fn: KGExpander | null): void {
  expander = fn;
}

export async function expandKnowledgeGraph(ctx: ReaderContext): Promise<KGExpansion> {
  const concepts = ctx.knowledge_graph.concepts;
  if (expander) {
    try {
      return await expander(concepts);
    } catch {
      /* fall through */
    }
  }
  return {
    prerequisites: ctx.knowledge_graph.prerequisites,
    related: ctx.knowledge_graph.related,
    parents: [],
    children: [],
    confused_with: [],
    exam_relevance: 0.5,
    revision_priority: 0.5,
  };
}
