/**
 * Embeddings integration barrel (Prompt 21.3).
 *
 * Interface-first surface. Adapters live behind `pipeline.ts` and
 * `provider.ts` so retrieval code never imports vendor SDKs.
 */
export * from "./types";
export { chunkText } from "./chunking";
export {
  generateEmbedding,
  generateEmbeddings,
  embedChunks,
  embedDocument,
  embedConversation,
  embedKnowledge,
  deleteEmbeddings,
} from "./pipeline";
export {
  cacheStats as embeddingCacheStats,
  cacheInvalidateHash as invalidateEmbeddingHash,
  hashText,
  __resetEmbeddingCacheForTesting,
} from "./cache";

/** Legacy P21.1 scaffold export retained. */
export interface EmbeddingsProvider {
  id: string;
  embed(input: string | string[], opts?: { model?: string }): Promise<{ vectors: number[][]; model: string }>;
}
export const embeddingsNotImplemented = () => {
  throw new Error("Use generateEmbedding / embedDocument from @/integrations/embeddings");
};
