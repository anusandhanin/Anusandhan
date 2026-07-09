/**
 * Vector index contracts (Prompt 21.3).
 */
import type { ChunkMetadata } from "@/integrations/embeddings/types";

export interface VectorRecord {
  id: string;
  vector: number[];
  text: string;
  metadata: ChunkMetadata;
}

export type MetadataFilter = Partial<{
  userId: string;
  exam: string;
  subject: string;
  chapter: string;
  language: string;
  documentId: string;
  noteId: string;
  sourceType: ChunkMetadata["sourceType"];
}>;

export interface SearchOptions {
  topK?: number;
  scoreThreshold?: number;
  filter?: MetadataFilter;
}

export interface HybridSearchOptions extends SearchOptions {
  keywords?: string;
  weights?: { semantic?: number; keyword?: number; metadata?: number };
  boostMetadata?: MetadataFilter;
}

export interface VectorSearchResult {
  id: string;
  score: number;
  text: string;
  metadata: ChunkMetadata;
  semanticScore?: number;
  keywordScore?: number;
  metadataScore?: number;
}

export interface VectorIndexAdapter {
  id: string;
  insert(record: VectorRecord): Promise<void>;
  batchInsert(records: VectorRecord[]): Promise<void>;
  update(record: VectorRecord): Promise<void>;
  delete(ids: string[]): Promise<void>;
  search(vector: number[], opts?: SearchOptions): Promise<VectorSearchResult[]>;
  searchHybrid(
    vector: number[],
    opts?: HybridSearchOptions,
  ): Promise<VectorSearchResult[]>;
  clear(): Promise<void>;
  size(): number;
}
