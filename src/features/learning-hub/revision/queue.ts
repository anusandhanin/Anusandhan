/**
 * Revision Queue — derive scheduled reviews from LearningHubData.
 *
 * SM-2-lite: each weak/learning topic gets an interval that grows with
 * mastery. `dueAt` compares against now to bucket the card.
 */
import type { LearningHubData } from "@/lib/learning-engine.functions";

export type RevisionBucket = "overdue" | "today" | "tomorrow" | "upcoming";

export type RevisionDifficulty = "easy" | "medium" | "hard";

export interface RevisionCard {
  id: string;
  concept: string;
  subject: string | null;
  difficulty: RevisionDifficulty;
  /** Minutes. */
  estimatedMinutes: number;
  /** 1-based, count of past reviews for this concept. */
  revisionNumber: number;
  /** 0-100 predicted retention right now. */
  retentionScore: number;
  bucket: RevisionBucket;
  /** Deep link target for one-click Start. */
  href: string;
  /** ISO */
  dueAt: string;
  /** ISO */
  lastReviewedAt: string | null;
}

const DAY = 86_400_000;

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

interface TopicAgg {
  subject: string | null;
  topic: string;
  correct: number;
  wrong: number;
  lastAt: string | null;
  reviews: number;
}

function difficultyFrom(mastery: number): RevisionDifficulty {
  if (mastery >= 70) return "easy";
  if (mastery >= 40) return "medium";
  return "hard";
}

function intervalDaysFor(mastery: number, reviews: number): number {
  const base = [0.5, 1, 2, 4, 7, 12, 20, 30];
  const idx = Math.max(0, Math.min(base.length - 1, reviews));
  const stretch = 0.6 + (mastery / 100) * 0.9;
  return Math.max(0.25, Math.round(base[idx]! * stretch * 10) / 10);
}

function bucketFor(dueAt: Date, now: Date): RevisionBucket {
  const midnightToday = new Date(now); midnightToday.setHours(0, 0, 0, 0);
  const midnightTomorrow = new Date(midnightToday.getTime() + DAY);
  const midnightDayAfter = new Date(midnightToday.getTime() + 2 * DAY);
  if (dueAt < midnightToday) return "overdue";
  if (dueAt < midnightTomorrow) return "today";
  if (dueAt < midnightDayAfter) return "tomorrow";
  return "upcoming";
}

export function buildRevisionQueue(data: LearningHubData): RevisionCard[] {
  const now = new Date();
  const agg = new Map<string, TopicAgg>();

  for (const r of data.recent) {
    if (!r.topic) continue;
    const key = `${r.subject ?? ""}|${r.topic}`;
    const cur = agg.get(key) ?? {
      subject: r.subject,
      topic: r.topic,
      correct: 0,
      wrong: 0,
      lastAt: null as string | null,
      reviews: 0,
    };
    if (r.outcome === "CORRECT") cur.correct++;
    if (r.outcome === "WRONG") cur.wrong++;
    if (r.outcome) cur.reviews++;
    if (!cur.lastAt || r.occurred_at > cur.lastAt) cur.lastAt = r.occurred_at;
    agg.set(key, cur);
  }
  for (const w of data.weak_topics) {
    if (!w.topic) continue;
    const key = `${w.subject ?? ""}|${w.topic}`;
    const cur = agg.get(key) ?? {
      subject: w.subject,
      topic: w.topic,
      correct: 0,
      wrong: 0,
      lastAt: null,
      reviews: 0,
    };
    cur.wrong = Math.max(cur.wrong, w.mistakes);
    agg.set(key, cur);
  }

  const cards: RevisionCard[] = [];
  for (const t of agg.values()) {
    const total = t.correct + t.wrong;
    if (total === 0 && !t.lastAt) continue;
    const mastery = total ? Math.round((t.correct / total) * 100) : 30;
    const interval = intervalDaysFor(mastery, t.reviews);
    const lastMs = t.lastAt ? new Date(t.lastAt).getTime() : now.getTime() - DAY * 3;
    const dueAt = new Date(lastMs + interval * DAY);
    const bucket = bucketFor(dueAt, now);
    // Predicted retention decays after due date.
    const overdueDays = Math.max(0, (now.getTime() - dueAt.getTime()) / DAY);
    const retention = Math.max(15, Math.min(99, Math.round(mastery - overdueDays * 6)));
    const q = encodeURIComponent(t.topic);
    cards.push({
      id: `rev:${slug((t.subject ?? "") + "-" + t.topic)}`,
      concept: t.topic,
      subject: t.subject,
      difficulty: difficultyFrom(mastery),
      estimatedMinutes: mastery >= 70 ? 4 : mastery >= 40 ? 8 : 12,
      revisionNumber: t.reviews + 1,
      retentionScore: retention,
      bucket,
      href: `/flashcards?topic=${q}`,
      dueAt: dueAt.toISOString(),
      lastReviewedAt: t.lastAt,
    });
  }

  // Order within buckets: overdue (worst retention first), today, tomorrow, upcoming.
  const rank: Record<RevisionBucket, number> = { overdue: 0, today: 1, tomorrow: 2, upcoming: 3 };
  return cards.sort((a, b) => {
    if (rank[a.bucket] !== rank[b.bucket]) return rank[a.bucket] - rank[b.bucket];
    return a.retentionScore - b.retentionScore;
  });
}

export function groupByBucket(cards: RevisionCard[]): Record<RevisionBucket, RevisionCard[]> {
  const out: Record<RevisionBucket, RevisionCard[]> = {
    overdue: [],
    today: [],
    tomorrow: [],
    upcoming: [],
  };
  for (const c of cards) out[c.bucket].push(c);
  return out;
}
