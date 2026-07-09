import type { ContentSource, EntityMetadata } from "../types";
import type { KnowledgeGraphEngine } from "../engine";
import { builtinSourceAdapters } from "./adapters";
import { PublishingWorkflow } from "./publishing";
import { computeIntelligence, type TopicIntelligence } from "./intelligence";
import { generateNotesForTopics, type TopicNotes } from "./notes";
import { generateFlashcards, type GeneratedFlashcard } from "./flashcards";
import { buildAllMindMaps, type MindMapNode } from "./mindmap";

export interface PopulationOptions {
  minPublishScore?: number;
  requireManualApproval?: (entityType: string) => boolean;
  concurrency?: number;
}

export interface PopulationSummary {
  documents: number;
  publishedEntities: string[];
  intelligence: TopicIntelligence[];
  notes: TopicNotes[];
  flashcards: GeneratedFlashcard[];
  mindMaps: MindMapNode[];
  publishing: ReturnType<PublishingWorkflow["all"]>;
  graphStats: { entities: number; relations: number };
}

/**
 * Coordinator that populates the existing KnowledgeGraphEngine from real
 * educational sources. It does NOT duplicate the KG infra — it only wires
 * source adapters, drives the ingestion queue, then runs the
 * evaluate → publish → notes/flashcards/mindmap → intelligence pass.
 */
export class PopulationCoordinator {
  readonly publishing = new PublishingWorkflow();
  private options: Required<PopulationOptions>;

  constructor(private engine: KnowledgeGraphEngine, options: PopulationOptions = {}) {
    this.options = {
      minPublishScore: options.minPublishScore ?? 0.6,
      requireManualApproval: options.requireManualApproval ?? (() => false),
      concurrency: options.concurrency ?? 4,
    };
    // Register the built-in adapters (idempotent).
    for (const a of builtinSourceAdapters) {
      if (!engine.sources.has(a.kind)) engine.sources.register(a);
    }
  }

  /** Enqueue and process a batch of real sources. */
  async populate(sources: ContentSource[], metadata: EntityMetadata = {}): Promise<PopulationSummary> {
    const publishedFromIngest: string[] = [];
    const limit = this.options.concurrency;
    for (let i = 0; i < sources.length; i += limit) {
      const batch = sources.slice(i, i + limit);
      const results = await Promise.all(batch.map((s) => this.engine.ingest(s, metadata)));
      for (const r of results) publishedFromIngest.push(...r.publishedEntities);
    }

    const published = this.publishing.publishReady(
      this.engine.graph,
      this.options.minPublishScore,
      (e) => this.options.requireManualApproval(e.type),
    );

    return {
      documents: sources.length,
      publishedEntities: Array.from(new Set([...publishedFromIngest, ...published])),
      intelligence: computeIntelligence(this.engine.graph),
      notes: generateNotesForTopics(this.engine.graph),
      flashcards: generateFlashcards(this.engine.graph),
      mindMaps: buildAllMindMaps(this.engine.graph),
      publishing: this.publishing.all(),
      graphStats: this.engine.graph.stats(),
    };
  }

  /** Admin console feed — aggregates metrics across the population layer. */
  adminSnapshot() {
    return {
      graph: this.engine.graph.stats(),
      metrics: this.engine.metrics.get(),
      publishing: this.publishing.all(),
      intelligence: computeIntelligence(this.engine.graph),
    };
  }
}

export const createPopulationCoordinator = (
  engine: KnowledgeGraphEngine,
  opts?: PopulationOptions,
) => new PopulationCoordinator(engine, opts);
