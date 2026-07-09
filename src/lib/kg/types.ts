export type EntityType =
  | "Exam" | "Subject" | "Unit" | "Chapter" | "Topic" | "Subtopic"
  | "Concept" | "Definition" | "Formula" | "Theorem" | "Rule"
  | "Diagram" | "Table" | "Example" | "WorkedExample"
  | "PracticeQuestion" | "PreviousYearQuestion" | "MockQuestion"
  | "Explanation" | "Flashcard" | "MindMap" | "LearningObjective"
  | "Difficulty" | "Skill" | "Competency" | "CommonMistake"
  | "Shortcut" | "Mnemonic" | "Resource" | "Reference"
  | "Video" | "Image" | "Document";

export type RelationType =
  | "requires" | "prerequisite" | "related_to" | "belongs_to" | "part_of"
  | "explains" | "derived_from" | "appears_in" | "tested_in"
  | "same_formula" | "same_concept" | "example_of" | "used_in"
  | "commonly_confused_with" | "opposite_of" | "supersedes" | "references";

export interface Citation {
  sourceId: string;
  documentId?: string;
  page?: number;
  section?: string;
  quote?: string;
  url?: string;
}

export interface EntityMetadata {
  language?: string;
  difficulty?: "easy" | "medium" | "hard" | "expert";
  exam?: string;
  subject?: string;
  chapter?: string;
  topic?: string;
  tags?: string[];
  extra?: Record<string, unknown>;
}

export interface KGEntity {
  id: string;
  type: EntityType;
  title: string;
  slug: string;
  summary?: string;
  description?: string;
  metadata: EntityMetadata;
  source?: string;
  author?: string;
  createdAt: string;
  updatedAt: string;
  embeddingId?: string;
  qualityScore: number;
  confidenceScore: number;
  version: number;
  citations: Citation[];
}

export interface KGRelation {
  id: string;
  type: RelationType;
  fromId: string;
  toId: string;
  confidence: number;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface ContentSource {
  id: string;
  kind:
    | "syllabus" | "government_pdf" | "ncert" | "oer" | "public_textbook"
    | "teacher_notes" | "student_notes" | "pyq" | "answer_key"
    | "notification" | "research" | "slides" | "markdown" | "docx"
    | "txt" | "html" | "csv" | "json" | "image" | "scanned_book"
    | "scanned_handwritten";
  uri: string;
  exam?: string;
  language?: string;
  provenance: Record<string, unknown>;
}

export interface RawDocument {
  sourceId: string;
  mime: string;
  bytes?: Uint8Array;
  text?: string;
  uri?: string;
}

export interface ExtractedText {
  sourceId: string;
  text: string;
  pages: { page: number; text: string; bbox?: [number, number, number, number] }[];
  images: { page: number; uri: string; ocrText?: string }[];
  tables: { page: number; rows: string[][] }[];
  formulas: { page: number; latex: string }[];
  headings: { page: number; level: number; text: string }[];
  citations: Citation[];
}

export interface Chunk {
  id: string;
  sourceId: string;
  text: string;
  tokens: number;
  order: number;
  hierarchy: { chapter?: string; topic?: string; subtopic?: string; heading?: string };
  location: { page?: number; startChar?: number; endChar?: number };
  metadata: EntityMetadata;
}

export interface ExtractionOutput {
  chunkId: string;
  title?: string;
  summary?: string;
  keywords: string[];
  concepts: { title: string; definition?: string; confidence: number }[];
  definitions: { term: string; definition: string; confidence: number }[];
  formulas: { latex: string; description?: string; confidence: number }[];
  theorems: { title: string; statement: string; confidence: number }[];
  facts: { fact: string; confidence: number }[];
  examples: { text: string; worked?: boolean; confidence: number }[];
  flashcards: { front: string; back: string; confidence: number }[];
  questions: {
    text: string;
    kind: "mcq" | "short" | "long" | "pyq";
    options?: string[];
    answer?: string;
    confidence: number;
  }[];
  learningObjectives: string[];
  difficulty?: "easy" | "medium" | "hard" | "expert";
  estimatedStudyMinutes?: number;
  commonMistakes: string[];
  examRelevance?: number;
  confidence: number;
}

export interface EmbeddingVector {
  id: string;
  ownerId: string;
  ownerType: "document" | "chunk" | "entity";
  model: string;
  vector: number[];
  createdAt: string;
  version: number;
}

export interface EvaluationResult {
  entityId: string;
  passed: boolean;
  score: number;
  issues: {
    kind:
      | "hallucination" | "duplicate" | "broken_relationship"
      | "low_confidence" | "incorrect_formula" | "incomplete_metadata"
      | "missing_citation" | "broken_reference" | "low_quality";
    message: string;
    severity: "info" | "warn" | "error";
  }[];
}

export interface Version<T> {
  entityId: string;
  version: number;
  snapshot: T;
  actor: string;
  createdAt: string;
  reason?: string;
}
