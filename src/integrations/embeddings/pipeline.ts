/**
 * High-level embedding pipeline (Prompt 21.3).
 *
 * Unified surface for callers. Handles cache lookups, batched provider
 * calls, and metadata propagation. Provider-agnostic.
 */
import { chunkText } from "./chunking";
import { cacheGet, cacheSet, hashText } from "./cache";
import { providerEmbed } from "./provider";
import { startTrace } from "@/integrations/monitoring";
import type {
  ChunkMetadata,
  ChunkingOptions,
  EmbedRequestOptions,
  EmbeddedChunk,
  TextChunk,
} from "./types";

const PROVIDER_FALLBACK = "google";
const MODEL_FALLBACK = "google/gemini-embedding-001";

export async function generateEmbedding(
  text: string,
  opts: EmbedRequestOptions = {},
): Promise<{ vector: number[]; model: string; provider: string }> {
  const [{ vector, model, provider }] = (await generateEmbeddings([text], opts)).items;
  return { vector, model, provider };
}

export async function generateEmbeddings(
  inputs: string[],
  opts: EmbedRequestOptions = {},
): Promise<{
  items: Array<{ vector: number[]; model: string; provider: string; cached: boolean }>;
}> {
  const trace = startTrace("embeddings.generate");
  const model = opts.model ?? MODEL_FALLBACK;
  const provider = model.split("/")[0] ?? PROVIDER_FALLBACK;

  const results: Array<{ vector: number[]; model: string; provider: string; cached: boolean } | null> = inputs.map(
    (text) => {
      const hit = cacheGet(provider, model, hashText(text));
      return hit ? { vector: hit, model, provider, cached: true } : null;
    },
  );

  const missIdx: number[] = [];
  const missTexts: string[] = [];
  results.forEach((r, i) => {
    if (!r) {
      missIdx.push(i);
      missTexts.push(inputs[i]);
    }
  });

  if (missTexts.length > 0) {
    const res = await providerEmbed(missTexts, opts);
    res.vectors.forEach((vector, j) => {
      const originalIdx = missIdx[j];
      const text = inputs[originalIdx];
      cacheSet(res.provider, res.model, hashText(text), vector);
      results[originalIdx] = { vector, model: res.model, provider: res.provider, cached: false };
    });
  }

  trace.end();
  return { items: results as NonNullable<(typeof results)[number]>[] };
}

export async function embedChunks(
  chunks: TextChunk[],
  opts: EmbedRequestOptions = {},
): Promise<EmbeddedChunk[]> {
  if (chunks.length === 0) return [];
  const { items } = await generateEmbeddings(
    chunks.map((c) => c.text),
    opts,
  );
  return chunks.map((c, i) => ({
    ...c,
    vector: items[i].vector,
    model: items[i].model,
    provider: items[i].provider,
  }));
}

export async function embedDocument(
  text: string,
  meta: Omit<ChunkMetadata, "chunkIndex" | "totalChunks">,
  chunking: ChunkingOptions = {},
  opts: EmbedRequestOptions = {},
): Promise<EmbeddedChunk[]> {
  const chunks = chunkText(text, meta, chunking);
  return embedChunks(chunks, opts);
}

export const embedConversation = embedDocument;
export const embedKnowledge = embedDocument;

export async function deleteEmbeddings(_ids: string[]): Promise<void> {
  // Deletion is delegated to the vector index; cache clears on hash invalidation.
  return;
}
