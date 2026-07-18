/**
 * Smart session builder — assembles today's session with a rationale.
 *
 * Never presents cards randomly. Orders the queue by:
 *  1) frequently-forgotten (lapses ≥ 3) — recover these first
 *  2) retention-dropped (ease < 1.9 & has history)
 *  3) exam-priority tags
 *  4) new cards (introduce gently)
 *  5) everything else, oldest-due first
 *
 * Returns a plan with counts + reasons so the UI can explain the
 * session in the student's language.
 */

import type { Flashcard } from "../flashcard-store";

export type SessionReason = { icon: string; label: string };

export type SessionPlan = {
  cards: Flashcard[];
  total: number;
  reviewCount: number;
  weakCount: number;
  priorityCount: number;
  newCount: number;
  estimatedMinutes: number;
  reasons: SessionReason[];
};

const MIN_PER_CARD = 0.4; // ~24s

export function buildIntelligentSession(
  due: Flashcard[],
  opts: { examPriorityTags?: string[] } = {},
): SessionPlan {
  const tags = (opts.examPriorityTags ?? []).map((t) => t.toLowerCase());

  const weak = due.filter((c) => c.review.lapses >= 3);
  const dropped = due.filter(
    (c) => !weak.includes(c) && c.review.ease < 1.9 && c.review.repetition > 0,
  );
  const priority = due.filter(
    (c) =>
      !weak.includes(c) &&
      !dropped.includes(c) &&
      tags.length &&
      c.tags.some((t) => tags.includes(t.toLowerCase())),
  );
  const fresh = due.filter(
    (c) => !weak.includes(c) && !dropped.includes(c) && !priority.includes(c) && !c.review.last_reviewed_at,
  );
  const rest = due.filter(
    (c) => !weak.includes(c) && !dropped.includes(c) && !priority.includes(c) && !fresh.includes(c),
  );

  const ordered = [...weak, ...dropped, ...priority, ...fresh, ...rest].sort((a, b) => {
    // stable inside buckets — earlier due first
    const ai = bucketIndex(a, weak, dropped, priority, fresh);
    const bi = bucketIndex(b, weak, dropped, priority, fresh);
    if (ai !== bi) return 0;
    return a.review.due_at.localeCompare(b.review.due_at);
  });

  const weakConcepts = new Set<string>();
  weak.concat(dropped).forEach((c) => {
    (c.concept_ids.length ? c.concept_ids : [c.topic ?? c.subject_id ?? c.id]).forEach((k) =>
      weakConcepts.add(String(k)),
    );
  });

  const priorityConcepts = new Set<string>();
  priority.forEach((c) => {
    (c.concept_ids.length ? c.concept_ids : [c.topic ?? c.subject_id ?? c.id]).forEach((k) =>
      priorityConcepts.add(String(k)),
    );
  });

  const total = ordered.length;
  const reviewCount = total - fresh.length;
  const reasons: SessionReason[] = [];
  if (reviewCount) reasons.push({ icon: "📅", label: `${reviewCount} reviews` });
  if (weakConcepts.size) reasons.push({ icon: "⚠️", label: `${weakConcepts.size} weak concepts` });
  if (priorityConcepts.size)
    reasons.push({ icon: "🎯", label: `${priorityConcepts.size} exam-priority` });
  if (fresh.length) reasons.push({ icon: "✨", label: `${fresh.length} new` });

  return {
    cards: ordered,
    total,
    reviewCount,
    weakCount: weakConcepts.size,
    priorityCount: priorityConcepts.size,
    newCount: fresh.length,
    estimatedMinutes: Math.max(1, Math.round(total * MIN_PER_CARD)),
    reasons,
  };
}

function bucketIndex(
  c: Flashcard,
  weak: Flashcard[],
  dropped: Flashcard[],
  priority: Flashcard[],
  fresh: Flashcard[],
): number {
  if (weak.includes(c)) return 0;
  if (dropped.includes(c)) return 1;
  if (priority.includes(c)) return 2;
  if (fresh.includes(c)) return 3;
  return 4;
}
