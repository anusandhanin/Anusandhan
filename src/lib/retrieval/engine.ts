import type { RetrievalQuery, RetrievalContext, RetrievalStrategyId, HybridSearchResponse } from "./types";
import { RetrievalQuerySchema } from "./types";
import { analyzeQuery, planRetrieval } from "./planner";
import { defaultRetrievers, type Retriever, type RetrieverContext } from "./retrievers";
import { assembleContext, buildCitations, heuristicReranker, mergeResults, scoreConfidence, type Reranker } from "./merge";
import type { KnowledgeGraph } from "@/lib/kg/graph/knowledge-graph";
import type { EmbeddingStore, EmbeddingProvider } from "@/lib/kg/embeddings/store";

export interface RetrievalCacheEntry { at: number; response: HybridSearchResponse; }
export class RetrievalCache {
  private map = new Map<string, RetrievalCacheEntry>();
  constructor(private ttlMs = 60_000) {}
  key(q: RetrievalQuery) { return JSON.stringify(q); }
  get(q: RetrievalQuery) {
    const entry = this.map.get(this.key(q));
    if (!entry) return undefined;
    if (Date.now() - entry.at > this.ttlMs) { this.map.delete(this.key(q)); return undefined; }
    return entry.response;
  }
  set(q: RetrievalQuery, response: HybridSearchResponse) {
    this.map.set(this.key(q), { at: Date.now(), response });
  }
  invalidate() { this.map.clear(); }
  size() { return this.map.size; }
}

export interface RetrievalEngineOptions {
  graph: KnowledgeGraph;
  embeddings: EmbeddingStore;
  embedder: EmbeddingProvider;
  retrievers?: Partial<Record<RetrievalStrategyId, Retriever>>;
  reranker?: Reranker;
  cache?: RetrievalCache;
}

export class RetrievalEngine {
  private retrievers: Record<RetrievalStrategyId, Retriever>;
  private reranker: Reranker;
  private cache: RetrievalCache;
  private ctx: RetrieverContext;

  constructor(private opts: RetrievalEngineOptions) {
    this.retrievers = { ...defaultRetrievers, ...(opts.retrievers ?? {}) } as Record<RetrievalStrategyId, Retriever>;
    this.reranker = opts.reranker ?? heuristicReranker;
    this.cache = opts.cache ?? new RetrievalCache();
    this.ctx = { graph: opts.graph, embeddings: opts.embeddings, embedder: opts.embedder };
  }

  async retrieve(input: unknown): Promise<HybridSearchResponse> {
    const query = RetrievalQuerySchema.parse(input);
    const cached = this.cache.get(query);
    if (cached) {
      cached.telemetry.cacheHits += 1;
      return cached;
    }

    const t0 = Date.now();
    const intent = analyzeQuery(query);
    const plan = planRetrieval(query, intent);
    const planMs = Date.now() - t0;

    const perStrategyMs: Record<string, number> = {};
    const groups = await Promise.all(
      plan.strategies.map(async (s) => {
        const ts = Date.now();
        const retriever = this.retrievers[s.id];
        const res = retriever ? await retriever.retrieve(query, s.limit, this.ctx) : [];
        perStrategyMs[s.id] = Date.now() - ts;
        return res;
      }),
    );

    const t1 = Date.now();
    const merged = mergeResults(groups, plan);
    const mergeMs = Date.now() - t1;

    const t2 = Date.now();
    const reranked = (await this.reranker.rerank(query.text, merged)).slice(0, query.limit);
    const rerankMs = Date.now() - t2;

    const confidence = scoreConfidence(reranked);
    const citations = buildCitations(reranked);

    const response: HybridSearchResponse = {
      results: reranked,
      confidence,
      citations,
      telemetry: {
        queryMs: Date.now() - t0,
        planMs,
        perStrategyMs,
        mergeMs,
        rerankMs,
        cacheHits: 0,
        cacheMisses: 1,
        totalCandidates: groups.reduce((a, g) => a + g.length, 0),
        returned: reranked.length,
      },
    };
    this.cache.set(query, response);
    return response;
  }

  async retrieveContext(input: unknown): Promise<RetrievalContext> {
    const query = RetrievalQuerySchema.parse(input);
    const response = await this.retrieve(query);
    const { text, used, included } = assembleContext(response.results, query.contextWindow);
    const intent = analyzeQuery(query);
    return {
      query,
      plan: planRetrieval(query, intent),
      results: included,
      contextText: text,
      citations: buildCitations(included),
      confidence: response.confidence,
      tokenBudget: query.contextWindow,
      tokensUsed: used,
      telemetry: response.telemetry,
    };
  }

  invalidateCache() { this.cache.invalidate(); }
}
