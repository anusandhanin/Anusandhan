import type { ContentSource, EntityMetadata } from "../types";
import type { CurriculumNodeSpec } from "../corpus/types";

export interface ExamPackManifest {
  examId: string;
  examName: string;
  aliases?: string[];
  conductingBody?: string;
  country?: string;
  language?: string;
  supportedLanguages?: string[];
  version: string;
  releaseDate?: string;
  lastUpdated?: string;
  officialWebsite?: string;
  officialNotificationUrl?: string;
  license?: string;
  corpusVersion?: string;
  knowledgeGraphVersion?: string;
  embeddingVersion?: string;
  packHash?: string;
  curriculum: CurriculumNodeSpec[];
  sources: ContentSource[];
  metadata?: EntityMetadata;
}

export type PackState =
  | "imported" | "validated" | "evaluated" | "approved"
  | "published" | "indexed" | "available";

export interface CoverageReport {
  subjects: number;
  chapters: number;
  topics: number;
  concepts: number;
  formulae: number;
  questions: number;
  pyqs: number;
  notes: number;
  flashcards: number;
  mindMaps: number;
  curriculumCoverage: number; // 0..1
}

export interface PackValidationIssue {
  kind:
    | "missing_subjects" | "missing_chapters" | "duplicate_topics"
    | "duplicate_concepts" | "duplicate_questions" | "broken_reference"
    | "missing_citation" | "invalid_formula" | "incomplete_coverage" | "low_confidence";
  severity: "info" | "warn" | "error";
  message: string;
  entityId?: string;
}
