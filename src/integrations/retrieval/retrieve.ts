/**
 * High-level retrieval pipeline (Prompt 21.3).
 *
 * Sequence: embed query → hybrid vector search → knowledge-graph
 * expansion → rerank → normalized result set.
 */
import { generateEmbedding } from "@/integrations/embeddings";
import { hybridSearch, type MetadataFilter, type VectorSearchResult } from "@/integrations/vector";
import { startTrace } from "@/integrations/monitoring";
import { expandWithGraph, graphExpansionToTerms } from "./graph";
import { rerank, type RerankContext } from "./rerank";

export interface RetrieveOptions {
  topK?: number;
  scoreThreshold?: number;
  filter?: MetadataFilter;
  weights?: { semantic?: number; keyword?: number; metadata?: number };
  useGraph?: boolean;
  userId?: string;
  exam?: string;
  subject?: string;
  chapter?: string;
}

export interface RetrievalResult {
  query: string;
  expandedTerms: string[];
  results: VectorSearchResult[];
  latencyMs: number;
}

export async function retrieve(
  query: string,
  opts: RetrieveOptions = {},
): Promise<RetrievalResult> {
  const trace = startTrace("retrieval.retrieve");
  const started = Date.now();

  const { vector } = await generateEmbedding(query, { userId: opts.userId });

  const graph = opts.useGraph
    ? await expandWithGraph(query, {
        exam: opts.exam,
        subject: opts.subject,
        chapter: opts.chapter,
      })
    : undefined;
  const expandedTerms = graph ? graphExpansionToTerms(graph) : [];
  const keywords = [query, ...expandedTerms].join(" ");

  const rawResults = await hybridSearch(vector, {
    topK: (opts.topK ?? 10) * 2,
    scoreThreshold: opts.scoreThreshold,
    filter: opts.filter,
    keywords,
    weights: opts.weights,
    boostMetadata: {
      exam: opts.exam,
      subject: opts.subject,
      chapter: opts.chapter,
    },
  });

  const rerankCtx: RerankContext = {
    userId: opts.userId,
    exam: opts.exam,
    subject: opts.subject,
  };
  const reranked = rerank(rawResults, rerankCtx).slice(0, opts.topK ?? 10);

  trace.end();
  return {
    query,
    expandedTerms,
    results: reranked,
    latencyMs: Date.now() - started,
  };
}

export const retrieveContext = retrieve;
export const retrieveKnowledge = (query: string, opts: RetrieveOptions = {}) =>
  retrieve(query, { ...opts, filter: { ...opts.filter, sourceType: "knowledge" } });
export const retrieveConversation = (query: string, opts: RetrieveOptions = {}) =>
  retrieve(query, { ...opts, filter: { ...opts.filter, sourceType: "conversation" } });
export const retrieveNotes = (query: string, opts: RetrieveOptions = {}) =>
  retrieve(query, { ...opts, filter: { ...opts.filter, sourceType: "note" } });
