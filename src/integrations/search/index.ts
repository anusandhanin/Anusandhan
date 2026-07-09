/**
 * Search integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export interface SearchProvider {
  id: string;
  query(input: { q: string; filters?: Record<string, unknown>; topK?: number }): Promise<Array<{ id: string; score: number; document: Record<string, unknown> }>>;
  index(items: Array<{ id: string; document: Record<string, unknown> }>): Promise<void>;
}

export const searchNotImplemented = () => {
  throw new Error("Search integration not implemented yet");
};
