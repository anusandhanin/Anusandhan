/**
 * Reader Ranking.
 *
 * Ranks retrieved documents against the current reader context using a
 * lightweight weighted-signal blend. Signals: topic match, chapter match,
 * mastery gap, recent activity, exam relevance, similarity, recency,
 * confidence. No ML — deterministic scoring so we can test it.
 */

import type { ReaderContext } from "@/lib/reader-ai/reader-ai-types";
import type { RetrievedDocument } from "./reader-retrieval";

export type RankedDocument = RetrievedDocument & {
  rank_score: number;
  signals: Record<string, number>;
};

const WEIGHTS = {
  similarity: 0.35,
  topic: 0.2,
  chapter: 0.1,
  mastery: 0.15,
  recency: 0.1,
  exam: 0.1,
};

function has(hay: string | undefined | null, needle: string | undefined | null): number {
  if (!hay || !needle) return 0;
  return hay.toLowerCase().includes(needle.toLowerCase()) ? 1 : 0;
}

export function rankDocuments(
  docs: RetrievedDocument[],
  ctx: ReaderContext,
): RankedDocument[] {
  const topic = ctx.note.topic ?? ctx.note.title;
  const chapter = ctx.note.chapter ?? "";
  const weak = new Set(ctx.mastery.weak_topics.map((s) => s.toLowerCase()));

  const ranked: RankedDocument[] = docs.map((d) => {
    const similarity = Math.min(1, d.score);
    const topicMatch = has(d.snippet, topic) || has(d.title, topic);
    const chapterMatch = has(d.title, chapter);
    const mastery = weak.has((d.title ?? "").toLowerCase()) ? 1 : 0;
    const recency = d.source === "current_chapter" || d.source === "current_note" ? 1 : 0.3;
    const exam = d.source === "pyqs" || d.source === "mocks" ? 1 : 0.4;

    const signals = { similarity, topic: topicMatch, chapter: chapterMatch, mastery, recency, exam };
    const rank_score =
      signals.similarity * WEIGHTS.similarity +
      signals.topic * WEIGHTS.topic +
      signals.chapter * WEIGHTS.chapter +
      signals.mastery * WEIGHTS.mastery +
      signals.recency * WEIGHTS.recency +
      signals.exam * WEIGHTS.exam;

    return { ...d, rank_score, signals };
  });

  return ranked.sort((a, b) => b.rank_score - a.rank_score);
}
