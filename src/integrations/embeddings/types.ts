/**
 * Embeddings layer types (Prompt 21.3).
 *
 * Provider-agnostic. Downstream retrieval never imports adapters directly.
 */

export type EmbeddingSourceType =
  | "document"
  | "note"
  | "flashcard"
  | "conversation"
  | "knowledge"
  | "chunk"
  | "other";

export interface ChunkMetadata {
  documentId?: string;
  noteId?: string;
  userId?: string;
  exam?: string;
  subject?: string;
  chapter?: string;
  language?: string;
  createdAt?: number;
  updatedAt?: number;
  sourceType: EmbeddingSourceType;
  chunkIndex: number;
  totalChunks: number;
  /** Arbitrary tags / passthrough metadata. */
  extra?: Record<string, string | number | boolean | undefined>;
}

export interface TextChunk {
  id: string;
  text: string;
  metadata: ChunkMetadata;
  /** hash of `text` used for cache lookups. */
  hash: string;
}

export interface EmbeddedChunk extends TextChunk {
  vector: number[];
  model: string;
  provider: string;
}

export interface ChunkingOptions {
  chunkSize?: number; // target chars
  overlap?: number; // chars
  minChunkLength?: number;
  maxChunkLength?: number;
}

export interface EmbedRequestOptions {
  model?: string;
  userId?: string;
}
