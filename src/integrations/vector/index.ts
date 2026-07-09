/**
 * Vector integration barrel (Prompt 21.3).
 */
export * from "./types";
export { cosineSimilarity, keywordScore, metadataScore } from "./ranking";
export {
  MemoryVectorIndex,
  getDefaultVectorIndex,
  __resetDefaultVectorIndexForTesting,
} from "./memory-index";
export {
  insertVectors,
  deleteVectors,
  semanticSearch,
  hybridSearch,
  vectorIndexSize,
} from "./search";

/** Legacy P21.1 scaffold export retained for back-compat. */
export interface VectorIndex {
  id: string;
  upsert(items: Array<{ id: string; vector: number[]; metadata?: Record<string, unknown> }>): Promise<void>;
  query(
    vector: number[],
    opts?: { topK?: number; filter?: Record<string, unknown> },
  ): Promise<Array<{ id: string; score: number; metadata?: Record<string, unknown> }>>;
  delete(ids: string[]): Promise<void>;
}
export const vectorNotImplemented = () => {
  throw new Error("Use semanticSearch / hybridSearch from @/integrations/vector");
};
