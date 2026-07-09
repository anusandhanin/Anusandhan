/**
 * Embeddings integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export interface EmbeddingsProvider {
  id: string;
  embed(input: string | string[], opts?: { model?: string }): Promise<{ vectors: number[][]; model: string }>;
}

export const embeddingsNotImplemented = () => {
  throw new Error("Embeddings integration not implemented yet");
};
