import type { ContentSource, RawDocument } from "../types";

export type ConnectorHealth = "healthy" | "degraded" | "down" | "unknown";

export interface ConnectorCapabilities {
  formats: string[];
  supportsIncremental: boolean;
  supportsResume: boolean;
  supportsScheduling: boolean;
  ocrRequired?: boolean;
}

export interface ConnectorConfig {
  auth?: { kind: "none" | "bearer" | "apiKey" | "basic"; token?: string; header?: string };
  headers?: Record<string, string>;
  timeoutMs?: number;
  retries?: number;
  rateLimitPerMin?: number;
  concurrency?: number;
  cache?: boolean;
  allowedDomains?: string[];
  maxBytes?: number;
}

export interface FetchedResource {
  source: ContentSource;
  raw: RawDocument;
  etag?: string;
  lastModified?: string;
  checksum?: string;
  bytes?: number;
  classification?: DocumentClassification;
  metadata?: Record<string, unknown>;
}

export type DocumentClassification =
  | "OfficialSyllabus" | "Notification" | "Book" | "ReferenceBook"
  | "LectureNotes" | "TeacherNotes" | "StudentNotes" | "ResearchPaper"
  | "QuestionPaper" | "AnswerKey" | "FormulaSheet" | "LabManual"
  | "Presentation" | "Unknown";

export interface ResourceConnector {
  readonly id: string;
  readonly capabilities: ConnectorCapabilities;
  supports(source: ContentSource): boolean;
  authenticate?(config: ConnectorConfig): Promise<void>;
  fetch(source: ContentSource, config?: ConnectorConfig): Promise<FetchedResource>;
  sync?(cursor?: string, config?: ConnectorConfig): AsyncIterable<ContentSource>;
  health(): Promise<ConnectorHealth>;
  disconnect?(): Promise<void>;
}
