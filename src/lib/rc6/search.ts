/**
 * RC6 — Unified Search.
 *
 * Deterministic ranker that scores heterogenous documents against
 * a query using title match, snippet match, concept overlap and
 * recency. Callers supply the corpus; RC6 guarantees a single
 * ranking rule so results feel coherent across every surface.
 */

import type { UnifiedSearchDoc, UnifiedSearchResult } from "./types";

function tokenize(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

function overlap(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const set = new Set(a);
  let hits = 0;
  for (const t of b) if (set.has(t)) hits++;
  return hits / Math.max(a.length, b.length);
}

function recencyBoost(iso?: string): number {
  if (!iso) return 0;
  const days = (Date.now() - new Date(iso).getTime()) / 86_400_000;
  if (days <= 1) return 0.15;
  if (days <= 7) return 0.08;
  if (days <= 30) return 0.03;
  return 0;
}

const KIND_WEIGHT: Record<UnifiedSearchDoc["kind"], number> = {
  concept: 1.1,
  chapter: 1.0,
  note: 0.95,
  flashcard: 0.9,
  quiz: 0.9,
  pyq: 1.05,
  mock_question: 1.0,
  raman_conversation: 0.85,
  upload: 0.9,
  planner_task: 0.8,
};

export function unifiedSearch(
  query: string,
  docs: UnifiedSearchDoc[],
  opts: { conceptIds?: string[]; limit?: number } = {},
): UnifiedSearchResult {
  const qTokens = tokenize(query);
  const limit = opts.limit ?? 25;
  const conceptSet = new Set(opts.conceptIds ?? []);

  const hits = docs
    .map((doc) => {
      const titleScore = overlap(qTokens, tokenize(doc.title)) * 0.6;
      const snippetScore = overlap(qTokens, tokenize(doc.snippet ?? "")) * 0.25;
      const conceptScore = doc.conceptIds && doc.conceptIds.some((c) => conceptSet.has(c)) ? 0.15 : 0;
      const raw = (titleScore + snippetScore + conceptScore + recencyBoost(doc.updatedAt))
        * (KIND_WEIGHT[doc.kind] ?? 1);
      const reason = titleScore > 0
        ? "Matches title"
        : snippetScore > 0
          ? "Matches content"
          : conceptScore > 0
            ? "Related concept"
            : "Recent activity";
      return { ...doc, score: Math.round(raw * 1000) / 1000, reason };
    })
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return { query, hits };
}
