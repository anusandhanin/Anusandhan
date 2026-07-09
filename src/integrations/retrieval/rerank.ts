/**
 * Deterministic reranker (Prompt 21.3).
 *
 * Blends similarity with freshness, exam/subject relevance, source
 * quality, and user ownership. Pure function — no randomness.
 */
import type { VectorSearchResult } from "@/integrations/vector";

export interface RerankContext {
  userId?: string;
  exam?: string;
  subject?: string;
  now?: number; // ms
}

const SOURCE_QUALITY: Record<string, number> = {
  document: 1.0,
  note: 0.95,
  knowledge: 0.9,
  flashcard: 0.85,
  conversation: 0.75,
  chunk: 0.7,
  other: 0.6,
};

const HALF_LIFE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export function rerank(
  results: VectorSearchResult[],
  ctx: RerankContext = {},
): VectorSearchResult[] {
  const now = ctx.now ?? Date.now();
  const scored = results.map((r) => {
    const m = r.metadata;
    const sim = r.score;
    const quality = SOURCE_QUALITY[m.sourceType] ?? 0.6;
    const ageMs = Math.max(0, now - (m.updatedAt ?? m.createdAt ?? now));
    const freshness = Math.pow(0.5, ageMs / HALF_LIFE_MS); // 1 → 0 over time
    const examMatch = ctx.exam && m.exam === ctx.exam ? 1 : 0;
    const subjectMatch = ctx.subject && m.subject === ctx.subject ? 1 : 0;
    const owned = ctx.userId && m.userId === ctx.userId ? 1 : 0;

    const score =
      0.55 * sim +
      0.15 * quality +
      0.1 * freshness +
      0.08 * examMatch +
      0.07 * subjectMatch +
      0.05 * owned;

    return { ...r, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored;
}
