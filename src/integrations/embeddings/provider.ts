/**
 * Embedding provider bridge (Prompt 21.3).
 *
 * Routes every embedding call through the P21.1 AI layer so retrieval
 * code never touches vendor SDKs. Failover + rate limiting are inherited.
 */
import { embeddings as aiEmbeddings } from "@/integrations/ai";
import type { EmbedRequestOptions } from "./types";

export interface RawEmbeddingResult {
  vectors: number[][];
  model: string;
  provider: string;
}

const DEFAULT_MODEL = "google/gemini-embedding-001";

export async function providerEmbed(
  inputs: string[],
  opts: EmbedRequestOptions = {},
): Promise<RawEmbeddingResult> {
  const res = await aiEmbeddings({
    input: inputs,
    model: opts.model ?? DEFAULT_MODEL,
    userId: opts.userId,
  });
  return {
    vectors: res.vectors,
    model: res.model,
    // AI layer returns model only; provider inferred from prefix.
    provider: res.model.split("/")[0] ?? "unknown",
  };
}
