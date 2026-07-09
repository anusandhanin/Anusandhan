import { describe, it, expect, beforeEach } from "bun:test";
import { chunkText } from "@/integrations/embeddings/chunking";
import {
  cacheGet,
  cacheSet,
  hashText,
  __resetEmbeddingCacheForTesting,
  cacheInvalidateHash,
  cacheStats,
} from "@/integrations/embeddings/cache";
import { cosineSimilarity, keywordScore, metadataScore } from "@/integrations/vector/ranking";
import { MemoryVectorIndex } from "@/integrations/vector/memory-index";
import { rerank } from "@/integrations/retrieval/rerank";
import { buildContext } from "@/integrations/retrieval/context";
import type { VectorSearchResult } from "@/integrations/vector";

const baseMeta = { sourceType: "document" as const };

describe("chunking", () => {
  it("splits long text with overlap", () => {
    const text = Array.from({ length: 20 }, (_, i) => `Paragraph number ${i} with some meaningful words to hit the minimum chunk length threshold.`).join("\n\n");
    const chunks = chunkText(text, { ...baseMeta, documentId: "doc-1" }, { chunkSize: 300, overlap: 40 });
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0].metadata.totalChunks).toBe(chunks.length);
    expect(chunks[0].hash).toHaveLength(8);
  });

  it("returns [] for empty input", () => {
    expect(chunkText("", { ...baseMeta })).toEqual([]);
  });
});

describe("embedding cache", () => {
  beforeEach(() => __resetEmbeddingCacheForTesting());

  it("hits after set and invalidates by hash", () => {
    const h = hashText("hello");
    expect(cacheGet("p", "m", h)).toBeUndefined();
    cacheSet("p", "m", h, [1, 2, 3]);
    expect(cacheGet("p", "m", h)).toEqual([1, 2, 3]);
    expect(cacheInvalidateHash(h)).toBe(1);
    expect(cacheGet("p", "m", h)).toBeUndefined();
    const s = cacheStats();
    expect(s.hits).toBeGreaterThan(0);
  });
});

describe("ranking primitives", () => {
  it("cosine similarity", () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
  });
  it("keyword score", () => {
    expect(keywordScore("cat dog", "the cat sat")).toBeGreaterThan(0);
    expect(keywordScore("", "anything")).toBe(0);
  });
  it("metadata score", () => {
    expect(metadataScore({ exam: "jee" }, { exam: "jee" })).toBe(1);
    expect(metadataScore({ exam: "jee" }, { exam: "neet" })).toBe(0);
  });
});

describe("memory vector index", () => {
  it("filters, ranks, and hybrid-scores", async () => {
    const idx = new MemoryVectorIndex();
    await idx.batchInsert([
      { id: "a", vector: [1, 0], text: "alpha exam physics", metadata: { ...baseMeta, chunkIndex: 0, totalChunks: 1, exam: "jee" } },
      { id: "b", vector: [0, 1], text: "beta exam chemistry", metadata: { ...baseMeta, chunkIndex: 0, totalChunks: 1, exam: "neet" } },
    ]);
    const sem = await idx.search([1, 0], { topK: 1 });
    expect(sem[0].id).toBe("a");

    const filtered = await idx.search([1, 0], { filter: { exam: "neet" } });
    expect(filtered.every((r) => r.metadata.exam === "neet")).toBe(true);

    const hybrid = await idx.searchHybrid([0, 1], { keywords: "chemistry", topK: 1 });
    expect(hybrid[0].id).toBe("b");
    expect(hybrid[0].keywordScore).toBeGreaterThan(0);
  });
});

describe("rerank + context builder", () => {
  const results: VectorSearchResult[] = [
    {
      id: "x",
      score: 0.6,
      text: "old note",
      metadata: { ...baseMeta, chunkIndex: 0, totalChunks: 1, updatedAt: 0, sourceType: "note" },
    },
    {
      id: "y",
      score: 0.5,
      text: "fresh document about physics",
      metadata: { ...baseMeta, chunkIndex: 0, totalChunks: 1, updatedAt: Date.now(), exam: "jee", sourceType: "document" },
    },
  ];

  it("rerank promotes fresh + exam match", () => {
    const out = rerank(results, { exam: "jee", now: Date.now() });
    expect(out[0].id).toBe("y");
  });

  it("buildContext dedupes and budgets", () => {
    const ctx = buildContext([...results, ...results], { maxTokens: 100 });
    expect(ctx.citations.length).toBe(ctx.usedIds.length);
    expect(new Set(ctx.usedIds).size).toBe(ctx.usedIds.length);
  });
});
