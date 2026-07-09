// Knowledge Graph provider — traverses concept relationships.

import { BaseQuestionProvider } from "./base";
import type { ProviderRetrieveRequest } from "./types";
import type { QuestionCandidate, RetrievalRequest } from "../types";

export type KGRelation =
  | "prerequisite"
  | "dependency"
  | "related"
  | "sibling"
  | "parent";

export interface KGTraversal {
  seed_concepts: string[];
  relations: KGRelation[];
  max_depth: number;
}

export type KGSource = (
  request: RetrievalRequest,
  traversal: KGTraversal,
) => Promise<{ questions: QuestionCandidate[]; concept_depth: Record<string, number> }>
  | { questions: QuestionCandidate[]; concept_depth: Record<string, number> };

export interface KGProviderOptions {
  source: KGSource;
  max_depth?: number;
  relations?: KGRelation[];
  priority?: number;
  cache_ttl_ms?: number;
}

export class KnowledgeGraphProvider extends BaseQuestionProvider {
  private source: KGSource;
  private maxDepth: number;
  private relations: KGRelation[];
  private lastDepthMap: Record<string, number> = {};

  constructor(opts: KGProviderOptions) {
    super({
      id: "knowledge_graph",
      name: "Knowledge Graph Expansion",
      kind: "graph",
      priority: opts.priority ?? 40,
      cache_ttl_ms: opts.cache_ttl_ms,
      capabilities: {
        supports_kg_traversal: true,
        supported_question_types: "*",
      },
    });
    this.source = opts.source;
    this.maxDepth = opts.max_depth ?? 2;
    this.relations = opts.relations ?? [
      "prerequisite",
      "related",
      "sibling",
      "parent",
    ];
  }

  protected async fetchRaw(
    input: ProviderRetrieveRequest,
  ): Promise<QuestionCandidate[]> {
    const seeds = collectSeedConcepts(input.request);
    if (!seeds.length) return [];
    const { questions, concept_depth } = await this.source(input.request, {
      seed_concepts: seeds,
      relations: this.relations,
      max_depth: this.maxDepth,
    });
    this.lastDepthMap = concept_depth ?? {};
    return input.limit ? questions.slice(0, input.limit) : questions;
  }

  protected explain(q: QuestionCandidate) {
    const depth = shallowestDepth(q.concept_ids ?? [], this.lastDepthMap);
    const confidence = Math.max(0.4, 0.9 - depth * 0.15);
    return {
      confidence,
      reason:
        depth === 0
          ? "direct concept match"
          : `KG expansion (depth ${depth})`,
    };
  }
}

function collectSeedConcepts(req: RetrievalRequest): string[] {
  const s = new Set<string>();
  req.learner?.weak_concepts?.forEach((c) => s.add(c));
  const bp = req.blueprint as unknown as {
    topics?: Array<{ concept_ids?: string[] }>;
  };
  bp.topics?.forEach((t) => t.concept_ids?.forEach((c) => s.add(c)));
  return Array.from(s);
}

function shallowestDepth(
  conceptIds: string[],
  depthMap: Record<string, number>,
): number {
  let min = Infinity;
  for (const c of conceptIds) {
    const d = depthMap[c];
    if (typeof d === "number" && d < min) min = d;
  }
  return min === Infinity ? 0 : min;
}
