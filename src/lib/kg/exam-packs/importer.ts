import type { KnowledgeGraphEngine } from "../engine";
import type { PopulationCoordinator } from "../population/coordinator";
import { CorpusBuilder } from "../corpus/builder";
import type { ExamPackManifest, CoverageReport, PackValidationIssue, PackState } from "./types";
import { computeCoverage, validatePack } from "./coverage";

export interface ImportedPack {
  manifest: ExamPackManifest;
  state: PackState;
  coverage: CoverageReport;
  issues: PackValidationIssue[];
  importedAt: string;
  history: { state: PackState; at: string }[];
}

/**
 * ExamPackImporter — orchestrates a full Exam Pack lifecycle through the
 * existing CorpusBuilder / PopulationCoordinator / KnowledgeGraphEngine.
 * It never duplicates infra — it wires manifest → curriculum → ingest →
 * validate → publish → index and tracks pack state + coverage.
 */
export class ExamPackImporter {
  private packs = new Map<string, ImportedPack>();
  private corpus: CorpusBuilder;

  constructor(private engine: KnowledgeGraphEngine, population: PopulationCoordinator) {
    this.corpus = new CorpusBuilder(engine, population);
  }

  async import(manifest: ExamPackManifest): Promise<ImportedPack> {
    this.validateManifest(manifest);
    const pack: ImportedPack = {
      manifest,
      state: "imported",
      coverage: emptyCoverage(),
      issues: [],
      importedAt: new Date().toISOString(),
      history: [{ state: "imported", at: new Date().toISOString() }],
    };
    this.packs.set(manifest.examId, pack);

    await this.corpus.importManifest({
      id: `pack:${manifest.examId}:${manifest.version}`,
      exam: manifest.examId,
      language: manifest.language,
      version: manifest.version,
      effectiveDate: manifest.releaseDate,
      curriculum: manifest.curriculum,
      sources: manifest.sources,
      metadata: {
        ...manifest.metadata,
        extra: {
          ...(manifest.metadata?.extra ?? {}),
          examName: manifest.examName,
          conductingBody: manifest.conductingBody,
          license: manifest.license,
          officialNotificationUrl: manifest.officialNotificationUrl,
          packHash: manifest.packHash,
        },
      },
    });
    this.advance(pack, "validated");

    pack.coverage = computeCoverage(this.engine.graph, manifest);
    pack.issues = validatePack(this.engine.graph, manifest);
    this.advance(pack, "evaluated");

    const hasBlocking = pack.issues.some((i) => i.severity === "error");
    if (!hasBlocking) {
      this.advance(pack, "approved");
      this.advance(pack, "published");
      this.advance(pack, "indexed");
      this.advance(pack, "available");
    }
    return pack;
  }

  private validateManifest(m: ExamPackManifest) {
    if (!m.examId) throw new Error("ExamPackManifest.examId required");
    if (!m.version) throw new Error("ExamPackManifest.version required");
    if (!Array.isArray(m.curriculum)) throw new Error("ExamPackManifest.curriculum required");
    if (!Array.isArray(m.sources)) throw new Error("ExamPackManifest.sources required");
  }

  private advance(pack: ImportedPack, state: PackState) {
    pack.state = state;
    pack.history.push({ state, at: new Date().toISOString() });
  }

  get(examId: string) { return this.packs.get(examId); }
  list() { return [...this.packs.values()]; }

  coverage(examId: string) {
    const pack = this.packs.get(examId);
    return pack ? computeCoverage(this.engine.graph, pack.manifest) : null;
  }

  /** Admin console feed. */
  adminSnapshot() {
    return this.list().map((p) => ({
      examId: p.manifest.examId,
      examName: p.manifest.examName,
      version: p.manifest.version,
      state: p.state,
      coverage: p.coverage,
      issues: p.issues.length,
      errors: p.issues.filter((i) => i.severity === "error").length,
    }));
  }
}

function emptyCoverage(): CoverageReport {
  return {
    subjects: 0, chapters: 0, topics: 0, concepts: 0, formulae: 0,
    questions: 0, pyqs: 0, notes: 0, flashcards: 0, mindMaps: 0,
    curriculumCoverage: 0,
  };
}

export const createExamPackImporter = (
  engine: KnowledgeGraphEngine,
  population: PopulationCoordinator,
) => new ExamPackImporter(engine, population);
