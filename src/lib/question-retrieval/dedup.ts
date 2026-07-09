import type { ScoredCandidate } from "./types";

/**
 * Deterministic deduplication: exact IDs, then content hash, then
 * concept-overlap near-duplicate detection. Keeps the highest-scored
 * representative of each cluster.
 */
export function deduplicate(
  scored: ScoredCandidate[],
  opts: { conceptOverlapThreshold?: number } = {},
): { kept: ScoredCandidate[]; removed: number } {
  const threshold = opts.conceptOverlapThreshold ?? 0.85;
  const seenIds = new Set<string>();
  const seenContent = new Set<string>();
  const seenAnswer = new Set<string>();
  const kept: ScoredCandidate[] = [];
  let removed = 0;

  const sorted = [...scored].sort((a, b) => b.scores.weighted - a.scores.weighted);

  for (const s of sorted) {
    const q = s.candidate;
    if (seenIds.has(q.id)) {
      removed++;
      continue;
    }
    if (q.content_hash && seenContent.has(q.content_hash)) {
      removed++;
      continue;
    }
    if (q.answer_hash && seenAnswer.has(q.answer_hash)) {
      removed++;
      continue;
    }

    // Concept near-duplicate
    const concepts = new Set(q.concept_ids ?? []);
    const isNearDup =
      concepts.size > 0 &&
      kept.some((k) => {
        const other = new Set(k.candidate.concept_ids ?? []);
        if (other.size === 0) return false;
        let inter = 0;
        for (const c of concepts) if (other.has(c)) inter++;
        const union = concepts.size + other.size - inter;
        return union > 0 && inter / union >= threshold;
      });

    if (isNearDup) {
      removed++;
      continue;
    }

    seenIds.add(q.id);
    if (q.content_hash) seenContent.add(q.content_hash);
    if (q.answer_hash) seenAnswer.add(q.answer_hash);
    kept.push(s);
  }

  return { kept, removed };
}
