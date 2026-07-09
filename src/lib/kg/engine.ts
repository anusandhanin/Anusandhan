import type { ContentSource, EntityMetadata } from "./types";
import { DocumentPipeline, plainTextParser } from "./pipeline/document";
import { chunkDocument } from "./pipeline/chunk";
import { ExtractionEngine, type ExtractionProvider } from "./extraction/engine";
import { KnowledgeGraph, populateFromExtraction } from "./graph/knowledge-graph";
import { EmbeddingStore, type EmbeddingProvider } from "./embeddings/store";
import { HybridSearch, type SearchFilters } from "./search/hybrid";
import { EvaluationEngine } from "./evaluation/engine";
import { VersionStore, ApprovalWorkflow } from "./versioning/store";
import { JobQueue } from "./workers/queue";
import { KGMetrics } from "./observability/metrics";
import { SourceRegistry } from "./sources/registry";

export interface KGEngineConfig {
  extraction: ExtractionProvider[];
  embeddings: EmbeddingProvider;
  minPublishScore?: number;
}

export class KnowledgeGraphEngine {
  graph = new KnowledgeGraph();
  documents = new DocumentPipeline();
  sources = new SourceRegistry();
  metrics = new KGMetrics();
  versions = new VersionStore();
  approvals = new ApprovalWorkflow();
  queue = new JobQueue();
  private extraction: ExtractionEngine;
  private embeddings: EmbeddingStore;
  private evaluation: EvaluationEngine;
  private searchEngine: HybridSearch;
  private minPublishScore: number;

  constructor(cfg: KGEngineConfig) {
    this.documents.register(plainTextParser);
    this.extraction = new ExtractionEngine(cfg.extraction);
    this.embeddings = new EmbeddingStore(cfg.embeddings);
    this.evaluation = new EvaluationEngine(this.graph);
    this.searchEngine = new HybridSearch(this.graph, this.embeddings, cfg.embeddings);
    this.minPublishScore = cfg.minPublishScore ?? 0.6;
  }

  async ingest(source: ContentSource, metadata: EntityMetadata = {}) {
    const adapter = this.sources.get(source.kind);
    const raw = await adapter.load(source);
    this.metrics.incr("documentsImported");
    const extracted = await this.documents.parse(raw);
    const chunks = chunkDocument(extracted, { ...metadata, exam: source.exam ?? metadata.exam, language: source.language ?? metadata.language });
    this.metrics.incr("chunksCreated", chunks.length);

    const publishedEntities: string[] = [];
    for (const chunk of chunks) {
      const t0 = Date.now();
      let output;
      try {
        output = await this.extraction.extract(chunk);
      } catch (e) {
        this.metrics.incr("failures");
        throw e;
      } finally {
        this.metrics.recordExtractionMs(Date.now() - t0);
      }

      if (output.confidence < this.minPublishScore) {
        // low confidence → retry with ensemble
        output = await this.extraction.extractEnsemble(chunk);
      }
      if (output.confidence < this.minPublishScore) continue;

      const { entities } = populateFromExtraction(this.graph, output, {
        sourceId: source.id,
        metadata: { ...chunk.metadata, ...metadata, exam: source.exam ?? metadata.exam },
        citations: extracted.citations,
      });
      this.metrics.incr("nodesGenerated", entities.length);
      for (const e of entities) this.versions.record(e, "system", "ingest");

      const embeddings = await this.embeddings.embed(entities.map((e) => ({
        ownerId: e.id, ownerType: "entity", text: `${e.title}\n${e.summary ?? ""}\n${e.description ?? ""}`,
      })));
      this.metrics.incr("embeddingsCreated", embeddings.length);

      for (const e of entities) {
        const evalRes = this.evaluation.evaluate(e);
        if (evalRes.passed && evalRes.score >= this.minPublishScore) publishedEntities.push(e.id);
      }
    }
    return { publishedEntities, stats: this.graph.stats() };
  }

  async search(query: string, opts: { filters?: SearchFilters; limit?: number; expandDepth?: number } = {}) {
    const t0 = Date.now();
    const hits = await this.searchEngine.search(query, opts);
    this.metrics.recordSearchMs(Date.now() - t0);
    return hits;
  }

  evaluateAll() { return this.evaluation.evaluateAll(); }
  stats() { return { ...this.graph.stats(), metrics: this.metrics.get() }; }
}

export const createKnowledgeGraphEngine = (cfg: KGEngineConfig) => new KnowledgeGraphEngine(cfg);
