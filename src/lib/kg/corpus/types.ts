import type { ContentSource, EntityMetadata } from "../types";

export interface CurriculumNodeSpec {
  level: "Exam" | "Subject" | "Unit" | "Chapter" | "Topic" | "Subtopic";
  title: string;
  aliases?: string[];
  official?: {
    publisher?: string;
    referenceUrl?: string;
    effectiveDate?: string;
    version?: string;
    department?: string;
    isbn?: string;
    license?: string;
  };
  children?: CurriculumNodeSpec[];
}

export interface CorpusManifest {
  id: string;
  exam: string;
  language?: string;
  version: string;
  effectiveDate?: string;
  curriculum?: CurriculumNodeSpec[];
  sources: ContentSource[];
  metadata?: EntityMetadata;
}
