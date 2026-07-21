// Slice 2.4 — Revision Intelligence Engine.
//
// Composes existing Performance Intelligence (weak/strong topics, mastery
// with last_practiced_at) into an SM-2-inspired revision schedule. No new
// schema, no duplicate analytics — the forgetting curve is derived from
// the same `user_concept_mastery` rows every other module already reads.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { TopicRow } from "@/lib/performance.functions";

/** Spaced-repetition intervals in days. Stage index 0..7. */
export const SRS_INTERVALS_DAYS = [0, 1, 3, 7, 14, 30, 60, 90] as const;
export type SrsStage = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type RevisionMode =
  | "flashcards" | "quick_notes" | "mind_map" | "pyq"
  | "rapid_fire" | "formula" | "definition" | "concept" | "mixed";

export type RevisionBucket =
  | "overdue" | "today" | "tomorrow" | "upcoming" | "never_revised";

export type RevisionItem = {
  concept_id: string;
  slug: string | null;
  title: string;
  subject: string | null;
  chapter: string | null;
  mastery: number;
  attempts: number;
  last_practiced_at: string | null;
  days_since: number | null;
  stage: SrsStage;
  next_due_at: string;
  days_until_due: number;
  bucket: RevisionBucket;
  retention: number;           // 0..100
  priority: number;            // 0..100
  recommended_mode: RevisionMode;
  estimated_minutes: number;
  cta: { label: string; to: string };
};

export type RevisionPlan = {
  generated_at: string;
  target_minutes: number;
  totals: {
    overdue: number;
    due_today: number;
    due_tomorrow: number;
    upcoming: number;
    never_revised: number;
    completed_today: number;
  };
  retention_score: number;     // 0..100 average across active concepts
  revision_streak: number;     // days
  queue: {
    today: RevisionItem[];
    tomorrow: RevisionItem[];
    upcoming: RevisionItem[];
    overdue: RevisionItem[];
    never_revised: RevisionItem[];
  };
  mission: {
    total_minutes: number;
    items: RevisionItem[];
    caption: string;
  };
};

function daysBetween(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (!isFinite(t)) return null;
  return Math.floor((Date.now() - t) / 86400000);
}

/** Derive current SRS stage from attempts + mastery. */
function deriveStage(mastery: number, attempts: number): SrsStage {
  if (attempts <= 0) return 0;
  if (mastery >= 0.95 && attempts >= 8) return 7;
  if (mastery >= 0.90 && attempts >= 6) return 6;
  if (mastery >= 0.85 && attempts >= 5) return 5;
  if (mastery >= 0.75) return 4;
  if (mastery >= 0.60) return 3;
  if (mastery >= 0.45) return 2;
  if (mastery >= 0.30) return 1;
  return 0;
}

/** Retention estimate 0..100 using an exponential forgetting curve. */
function retentionScore(mastery: number, stage: SrsStage, daysSince: number | null): number {
  if (daysSince == null) return Math.round(mastery * 100);
  const interval = Math.max(1, SRS_INTERVALS_DAYS[stage] || 1);
  // Ebbinghaus-style: R = base * e^(-t / (interval * stability))
  const stability = 0.9 + mastery * 0.6;
  const r = Math.max(0, Math.min(1, mastery)) * Math.exp(-daysSince / (interval * stability));
  return Math.round(Math.max(0, Math.min(1, r)) * 100);
}

function recommendMode(mastery: number, subject: string | null): RevisionMode {
  const s = (subject || "").toLowerCase();
  if (mastery < 0.35) return "quick_notes";
  if (mastery < 0.55) return s.includes("math") || s.includes("physics") ? "formula" : "definition";
  if (mastery < 0.75) return "flashcards";
  if (mastery < 0.9) return s.includes("math") ? "pyq" : "rapid_fire";
  return "mind_map";
}

function ctaFor(mode: RevisionMode): { label: string; to: string } {
  switch (mode) {
    case "flashcards": return { label: "Review flashcards", to: "/ai/flashcards-studio" };
    case "quick_notes": return { label: "Re-read notes", to: "/notes/workspace" };
    case "mind_map": return { label: "Open mind map", to: "/mind-maps" };
    case "pyq": return { label: "Solve PYQs", to: "/pyqs" };
    case "rapid_fire": return { label: "Rapid quiz", to: "/ai/quiz-studio" };
    case "formula": return { label: "Formula review", to: "/notes/workspace" };
    case "definition": return { label: "Definition drill", to: "/ai/flashcards-studio" };
    case "concept": return { label: "Ask Raman", to: "/ai/nova" };
    case "mixed": return { label: "Mixed revision", to: "/ai/quiz-studio" };
  }
}

function minutesFor(mode: RevisionMode): number {
  switch (mode) {
    case "flashcards": return 8;
    case "quick_notes": return 10;
    case "mind_map": return 5;
    case "pyq": return 15;
    case "rapid_fire": return 6;
    case "formula": return 8;
    case "definition": return 5;
    case "concept": return 6;
    case "mixed": return 12;
  }
}

export const getRevisionPlan = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { target_minutes?: number } | undefined) => ({
    target_minutes: Math.max(10, Math.min(120, d?.target_minutes ?? 45)),
  }))
  .handler(async ({ context, data }): Promise<RevisionPlan> => {
    const sb = context.supabase;
    const userId = context.userId as string;

    // Pull the broadest weak+strong view so every concept lives somewhere.
    const [weakRes, strongRes, streakRes] = await Promise.all([
      sb.rpc("get_weak_topics" as never, { _limit: 40 } as never),
      sb.rpc("get_strong_topics" as never, { _limit: 40 } as never),
      sb.from("user_streaks").select("current_streak").eq("user_id", userId).maybeSingle(),
    ]);

    const raw = [
      ...(((weakRes.data ?? []) as TopicRow[]) || []),
      ...(((strongRes.data ?? []) as TopicRow[]) || []),
    ].filter(Boolean);

    // Dedupe by concept_id (weak+strong can overlap on boundary cases).
    const seen = new Set<string>();
    const rows: TopicRow[] = [];
    for (const r of raw) {
      if (r?.concept_id && !seen.has(r.concept_id)) { seen.add(r.concept_id); rows.push(r); }
    }

    const now = Date.now();
    const items: RevisionItem[] = rows.map((r) => {
      const mastery = Math.max(0, Math.min(1, Number(r.mastery ?? 0)));
      const attempts = Number(r.attempts ?? 0);
      const stage = deriveStage(mastery, attempts);
      const daysSince = daysBetween(r.last_practiced_at ?? null);
      const interval = SRS_INTERVALS_DAYS[stage] || 1;
      const lastMs = r.last_practiced_at ? new Date(r.last_practiced_at).getTime() : now - interval * 86400000;
      const nextDueMs = lastMs + interval * 86400000;
      const daysUntil = Math.round((nextDueMs - now) / 86400000);
      const retention = retentionScore(mastery, stage, daysSince);
      const mode = recommendMode(mastery, r.subject);
      const est = minutesFor(mode);

      const bucket: RevisionBucket =
        attempts === 0 ? "never_revised" :
        daysUntil < 0 ? "overdue" :
        daysUntil === 0 ? "today" :
        daysUntil === 1 ? "tomorrow" : "upcoming";

      // Priority 0..100 — inverse retention weighted by overdueness + weakness.
      const overduePenalty = daysUntil < 0 ? Math.min(30, -daysUntil * 3) : 0;
      const weaknessBoost = (1 - mastery) * 30;
      const staleBoost = daysSince != null ? Math.min(20, daysSince / 3) : 10;
      const priority = Math.round(
        Math.max(0, Math.min(100, (100 - retention) * 0.5 + overduePenalty + weaknessBoost + staleBoost * 0.3))
      );

      return {
        concept_id: r.concept_id,
        slug: r.slug ?? null,
        title: r.title,
        subject: r.subject,
        chapter: r.chapter,
        mastery,
        attempts,
        last_practiced_at: r.last_practiced_at ?? null,
        days_since: daysSince,
        stage,
        next_due_at: new Date(nextDueMs).toISOString(),
        days_until_due: daysUntil,
        bucket,
        retention,
        priority,
        recommended_mode: mode,
        estimated_minutes: est,
        cta: ctaFor(mode),
      };
    });

    items.sort((a, b) => b.priority - a.priority);

    const bucket = (b: RevisionBucket) => items.filter((i) => i.bucket === b);
    const today = bucket("today");
    const overdue = bucket("overdue");
    const tomorrow = bucket("tomorrow");
    const upcoming = bucket("upcoming");
    const never = bucket("never_revised");

    // Build the daily mission: pack overdue+today first, then never-revised,
    // until we fill the target minutes.
    const missionPool = [...overdue, ...today, ...never];
    const missionItems: RevisionItem[] = [];
    let total = 0;
    for (const it of missionPool) {
      if (total + it.estimated_minutes > data.target_minutes && missionItems.length >= 3) break;
      missionItems.push(it);
      total += it.estimated_minutes;
      if (total >= data.target_minutes) break;
    }

    const retentionAvg = items.length
      ? Math.round(items.reduce((s, i) => s + i.retention, 0) / items.length)
      : 100;

    const caption = missionItems.length
      ? `${missionItems.length} focused revision${missionItems.length === 1 ? "" : "s"} · ~${total} min`
      : "You're on top of your revisions — great work!";

    return {
      generated_at: new Date().toISOString(),
      target_minutes: data.target_minutes,
      totals: {
        overdue: overdue.length,
        due_today: today.length,
        due_tomorrow: tomorrow.length,
        upcoming: upcoming.length,
        never_revised: never.length,
        completed_today: 0, // reserved — filled by future ingestion of learning_events
      },
      retention_score: retentionAvg,
      revision_streak: Number(streakRes.data?.current_streak ?? 0),
      queue: { today, tomorrow, upcoming, overdue, never_revised: never },
      mission: { total_minutes: total, items: missionItems, caption },
    };
  });
