/**
 * Production chunking pipeline (Prompt 21.3).
 *
 * Splits text into overlap-aware chunks while preserving paragraph,
 * heading, list, table (text), and sentence boundaries where possible.
 * Pure functions — Workers safe.
 */
import type { ChunkMetadata, ChunkingOptions, TextChunk } from "./types";
import { hashText } from "./cache";

const DEFAULTS: Required<ChunkingOptions> = {
  chunkSize: 900,
  overlap: 120,
  minChunkLength: 80,
  maxChunkLength: 1600,
};

/** Split on blank lines, markdown headings, list markers, table rows. */
function splitBlocks(text: string): string[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];
  // Preserve heading / list / table lines as their own block boundaries.
  const parts = normalized.split(/\n{2,}|(?=^#{1,6}\s)|(?=^[-*+]\s)|(?=^\|)/m);
  return parts.map((p) => p.trim()).filter(Boolean);
}

/** Split a block into sentences without breaking on abbreviations too aggressively. */
function splitSentences(block: string): string[] {
  const parts = block.split(/(?<=[.!?])\s+(?=[A-Z0-9])/);
  return parts.map((s) => s.trim()).filter(Boolean);
}

export function chunkText(
  text: string,
  metaBase: Omit<ChunkMetadata, "chunkIndex" | "totalChunks">,
  opts: ChunkingOptions = {},
): TextChunk[] {
  const cfg = { ...DEFAULTS, ...opts };
  const blocks = splitBlocks(text);
  if (blocks.length === 0) return [];

  const buffers: string[] = [];
  let current = "";

  const flush = () => {
    const trimmed = current.trim();
    if (trimmed.length >= cfg.minChunkLength) buffers.push(trimmed);
    current = "";
  };

  for (const block of blocks) {
    // Oversized block → sentence split
    if (block.length > cfg.maxChunkLength) {
      for (const sentence of splitSentences(block)) {
        if ((current + " " + sentence).length > cfg.chunkSize) {
          flush();
          // seed overlap from tail of previous
          const tail = buffers[buffers.length - 1]?.slice(-cfg.overlap) ?? "";
          current = tail ? tail + " " + sentence : sentence;
        } else {
          current = current ? current + " " + sentence : sentence;
        }
      }
      continue;
    }

    if ((current + "\n\n" + block).length > cfg.chunkSize && current) {
      flush();
      const tail = buffers[buffers.length - 1]?.slice(-cfg.overlap) ?? "";
      current = tail ? tail + "\n\n" + block : block;
    } else {
      current = current ? current + "\n\n" + block : block;
    }
  }
  flush();

  // Fallback: if we produced nothing but text exists, keep a single truncated chunk.
  if (buffers.length === 0 && text.trim()) {
    buffers.push(text.trim().slice(0, cfg.maxChunkLength));
  }

  const total = buffers.length;
  return buffers.map((body, i) => {
    const hash = hashText(body);
    return {
      id: `${metaBase.sourceType}:${metaBase.documentId ?? metaBase.noteId ?? "anon"}:${i}:${hash.slice(0, 8)}`,
      text: body,
      hash,
      metadata: { ...metaBase, chunkIndex: i, totalChunks: total },
    };
  });
}
