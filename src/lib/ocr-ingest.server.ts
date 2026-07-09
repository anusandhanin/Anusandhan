/**
 * OCR ingestion helpers (Prompt 21.4).
 *
 * One-call pipeline: OCR → chunk → embed → insert into vector index.
 * Server-only. All privileged auth checks live in the calling server
 * function; this helper is pure orchestration.
 */
import { extractText, type ExtractOptions } from "@/integrations/ocr";
import { chunkText, embedChunks } from "@/integrations/embeddings";
import { insertVectors } from "@/integrations/vector";
import type { ChunkMetadata } from "@/integrations/embeddings/types";

export interface IngestOptions extends ExtractOptions {
  meta: Omit<ChunkMetadata, "chunkIndex" | "totalChunks">;
}

export interface IngestResult {
  documentId?: string;
  text: string;
  strategy: "native" | "vision" | "hybrid";
  chunks: number;
  vectors: number;
  latencyMs: number;
}

export async function ingestDocument(opts: IngestOptions): Promise<IngestResult> {
  const started = Date.now();
  const ocr = await extractText(opts);
  const chunks = chunkText(ocr.text, opts.meta);
  const embedded = await embedChunks(chunks, { userId: opts.userId });
  await insertVectors(
    embedded.map((c) => ({
      id: c.id,
      vector: c.vector,
      text: c.text,
      metadata: c.metadata,
    })),
  );
  return {
    documentId: opts.meta.documentId,
    text: ocr.text,
    strategy: ocr.strategy,
    chunks: chunks.length,
    vectors: embedded.length,
    latencyMs: Date.now() - started,
  };
}
