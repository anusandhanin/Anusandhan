/**
 * Graph Link Resolver — pluggable service that turns an infographic's
 * concepts/topics into references across the Learning Memory graph
 * (notes, flashcards, quizzes, mind maps, reader sections, PYQs, mocks).
 *
 * The concrete backend is injected so this module stays free of Supabase
 * and framework imports. Route/server-fn wires a real provider; tests
 * pass a fake.
 */

import type {
  InfographicArtifact,
  KnowledgeNodeRef,
  LearningResourceRef,
} from "../learning/artifact";

export interface GraphResolveInput {
  topics: string[];
  concepts: string[];
  subject?: string;
  chapter?: string;
  exam?: string;
}

export interface GraphResolveResult {
  knowledgeNodes: KnowledgeNodeRef[];
  linkedResources: LearningResourceRef[];
}

export interface GraphResolver {
  resolve(input: GraphResolveInput): Promise<GraphResolveResult>;
}

/** No-op resolver — safe default when the graph service is unavailable. */
export const nullGraphResolver: GraphResolver = {
  async resolve() {
    return { knowledgeNodes: [], linkedResources: [] };
  },
};

let activeResolver: GraphResolver = nullGraphResolver;

export function registerGraphResolver(resolver: GraphResolver): void {
  activeResolver = resolver;
}

export function getGraphResolver(): GraphResolver {
  return activeResolver;
}

/** Merge new graph data into an artifact without duplicating refs. */
export function mergeGraph(
  artifact: InfographicArtifact,
  result: GraphResolveResult,
): InfographicArtifact {
  const nodeKey = (n: KnowledgeNodeRef) => n.conceptId;
  const resKey = (r: LearningResourceRef) => `${r.kind}:${r.id}`;
  const nodes = new Map(artifact.knowledgeNodes.map((n) => [nodeKey(n), n]));
  for (const n of result.knowledgeNodes) nodes.set(nodeKey(n), n);
  const resources = new Map(artifact.linkedResources.map((r) => [resKey(r), r]));
  for (const r of result.linkedResources) resources.set(resKey(r), r);
  return {
    ...artifact,
    knowledgeNodes: [...nodes.values()],
    linkedResources: [...resources.values()],
    lastEditedAt: new Date().toISOString(),
  };
}
