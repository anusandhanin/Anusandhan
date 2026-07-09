import type { PopulationCoordinator, PopulationSummary } from "../population/coordinator";
import type { KnowledgeGraphEngine } from "../engine";
import { buildCurriculum } from "./curriculum";
import { findDuplicates } from "./dedup";
import type { CorpusManifest } from "./types";

export interface CorpusImportResult {
  manifestId: string;
  exam: string;
  version: string;
  curriculumNodes: number;
  population: PopulationSummary;
  duplicates: { canonicalId: string; duplicateIds: string[] }[];
  publishedAt: string;
}

/**
 * Orchestrates importing an entire educational corpus manifest into the
 * existing KnowledgeGraphEngine via the PopulationCoordinator. It never
 * duplicates infrastructure — it wires curriculum, sources, dedup, and
 * publishing together.
 */
export class CorpusBuilder {
  private history: CorpusImportResult[] = [];

  constructor(
    private engine: KnowledgeGraphEngine,
    private population: PopulationCoordinator,
  ) {}

  async importManifest(manifest: CorpusManifest): Promise<CorpusImportResult> {
    // 1. Build curriculum scaffolding first so extraction attaches to it.
    const curriculum = manifest.curriculum
      ? buildCurriculum(this.engine.graph, manifest.curriculum, {
          exam: manifest.exam,
          metadata: { language: manifest.language, ...manifest.metadata },
        })
      : [];

    // 2. Ingest all real sources via the existing population pipeline.
    const population = await this.population.populate(manifest.sources, {
      exam: manifest.exam,
      language: manifest.language,
      ...manifest.metadata,
      extra: { manifestId: manifest.id, corpusVersion: manifest.version, effectiveDate: manifest.effectiveDate },
    });

    // 3. Resolve duplicates across the newly-populated graph.
    const duplicates = findDuplicates(this.engine.graph).map((c) => ({
      canonicalId: c.canonical.id,
      duplicateIds: c.duplicates.map((d) => d.id),
    }));

    const result: CorpusImportResult = {
      manifestId: manifest.id,
      exam: manifest.exam,
      version: manifest.version,
      curriculumNodes: curriculum.length,
      population,
      duplicates,
      publishedAt: new Date().toISOString(),
    };
    this.history.push(result);
    return result;
  }

  imports() { return [...this.history]; }
  latestFor(exam: string) { return [...this.history].reverse().find((h) => h.exam === exam); }
}

export const createCorpusBuilder = (engine: KnowledgeGraphEngine, population: PopulationCoordinator) =>
  new CorpusBuilder(engine, population);
