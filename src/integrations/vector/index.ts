/**
 * Vector search integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export interface VectorIndex {
  id: string;
  upsert(items: Array<{ id: string; vector: number[]; metadata?: Record<string, unknown> }>): Promise<void>;
  query(vector: number[], opts?: { topK?: number; filter?: Record<string, unknown> }): Promise<Array<{ id: string; score: number; metadata?: Record<string, unknown> }>>;
  delete(ids: string[]): Promise<void>;
}

export const vectorNotImplemented = () => {
  throw new Error("Vector search integration not implemented yet");
};
