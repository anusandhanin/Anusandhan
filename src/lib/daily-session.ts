// Build a personalized daily revision session across all of a user's flashcards.
// Blends smart categories to fit a time budget (or card cap).

import { categorizeCard, estimateRetention, isDue, type SmartCategory } from "@/lib/srs";

export interface DailySessionCard {
  card_id: string;
  deck_id: string;
  category: SmartCategory;
  retention: number;
  priority: number;
}

export interface DailySessionInput {
  cards: Array<{ id: string; deck_id: string }>;
  reviews: Array<{
    card_id: string;
    next_review_at?: string | null;
    last_reviewed_at?: string | null;
    repetitions?: number | null;
    interval_days?: number | null;
    stability?: number | null;
    difficulty?: number | null;
  }>;
  /** Total study time available today. */
  targetMinutes?: number;
  /** Rough seconds per card estimate for time-budget sizing. */
  secondsPerCard?: number;
  /** Absolute maximum cards to include. */
  maxCards?: number;
}

export interface DailySessionPlan {
  cards: DailySessionCard[];
  counts: Record<SmartCategory, number>;
  targetMinutes: number;
  estimatedMinutes: number;
}

// Higher = studied earlier in the session.
const CATEGORY_WEIGHT: Record<SmartCategory, number> = {
  critical: 100,
  high_risk: 80,
  due: 60,
  recent: 20,
  new: 10,
  mastered: 5,
};

// Target mix of the session — used as soft quotas when we have plenty of cards.
const CATEGORY_QUOTA: Record<SmartCategory, number> = {
  critical: 0.35,
  high_risk: 0.30,
  due: 0.20,
  recent: 0.10,
  new: 0.05,
  mastered: 0.0,
};

/** Build a mixed daily revision queue. Deterministic and pure. */
export function buildDailySession(input: DailySessionInput): DailySessionPlan {
  const secondsPerCard = input.secondsPerCard ?? 12;
  const targetMinutes = Math.max(1, Math.min(120, input.targetMinutes ?? 10));
  const targetCards = input.maxCards ?? Math.max(5, Math.min(80, Math.round((targetMinutes * 60) / secondsPerCard)));

  const reviewByCard = new Map(input.reviews.map((r) => [r.card_id, r]));
  const scored: DailySessionCard[] = input.cards.map((c) => {
    const r = reviewByCard.get(c.id) ?? null;
    const category = categorizeCard(r);
    const retention = r ? estimateRetention({
      last_reviewed_at: r.last_reviewed_at,
      stability: r.stability ?? undefined,
      interval_days: r.interval_days ?? undefined,
    }) : 0;
    // Priority: category weight + urgency (lower retention → more urgent) + overdue nudge.
    const overdue = isDue(r?.next_review_at ?? null) ? 10 : 0;
    const urgency = (1 - retention) * 40;
    return {
      card_id: c.id,
      deck_id: c.deck_id,
      category,
      retention,
      priority: CATEGORY_WEIGHT[category] + urgency + overdue,
    };
  });

  // Bucket by category, sort each bucket by priority desc.
  const buckets: Record<SmartCategory, DailySessionCard[]> = {
    critical: [], high_risk: [], due: [], recent: [], mastered: [], new: [],
  };
  for (const c of scored) buckets[c.category].push(c);
  for (const cat of Object.keys(buckets) as SmartCategory[]) {
    buckets[cat].sort((a, b) => b.priority - a.priority);
  }

  // Draw from buckets using soft quotas, then fill remaining slots by priority.
  const picked: DailySessionCard[] = [];
  const seen = new Set<string>();
  for (const cat of Object.keys(buckets) as SmartCategory[]) {
    const quota = Math.ceil(targetCards * CATEGORY_QUOTA[cat]);
    for (const c of buckets[cat].slice(0, quota)) {
      if (seen.has(c.card_id)) continue;
      picked.push(c); seen.add(c.card_id);
      if (picked.length >= targetCards) break;
    }
    if (picked.length >= targetCards) break;
  }

  if (picked.length < targetCards) {
    const remaining = scored
      .filter((c) => !seen.has(c.card_id))
      .sort((a, b) => b.priority - a.priority);
    for (const c of remaining) {
      picked.push(c); seen.add(c.card_id);
      if (picked.length >= targetCards) break;
    }
  }

  // Interleave: alternate high-priority buckets so the student isn't stuck on one type.
  picked.sort((a, b) => b.priority - a.priority);
  const interleaved: DailySessionCard[] = [];
  const perCat: Record<SmartCategory, DailySessionCard[]> = {
    critical: [], high_risk: [], due: [], recent: [], mastered: [], new: [],
  };
  for (const c of picked) perCat[c.category].push(c);
  const order: SmartCategory[] = ["critical", "high_risk", "due", "recent", "new", "mastered"];
  while (interleaved.length < picked.length) {
    let advanced = false;
    for (const cat of order) {
      const next = perCat[cat].shift();
      if (next) { interleaved.push(next); advanced = true; }
    }
    if (!advanced) break;
  }

  const counts: Record<SmartCategory, number> = {
    critical: 0, high_risk: 0, due: 0, recent: 0, mastered: 0, new: 0,
  };
  for (const c of interleaved) counts[c.category]++;

  return {
    cards: interleaved,
    counts,
    targetMinutes,
    estimatedMinutes: Math.max(1, Math.round((interleaved.length * secondsPerCard) / 60)),
  };
}

/** Resolve the student's daily study-time budget from mission/profile settings. */
export function resolveDailyMinutes(opts: {
  todayMission?: { estimated_minutes?: number | null } | null;
  learnerProfile?: { daily_study_minutes?: number | null } | null | undefined;
  fallback?: number;
}): number {
  const fromMission = opts.todayMission?.estimated_minutes;
  if (typeof fromMission === "number" && fromMission > 0) return fromMission;
  const fromProfile = opts.learnerProfile?.daily_study_minutes;
  if (typeof fromProfile === "number" && fromProfile > 0) return fromProfile;
  return opts.fallback ?? 10;
}
