// Slice 2.2c — Adaptive Recommendation Engine.
//
// Server-computed "what should I do next?" list. Reuses Performance
// Intelligence RPCs (get_performance_snapshot / get_weak_topics /
// get_strong_topics) plus the Exam Profile signals — no new schema,
// no duplicated analytics logic.
//
// The engine is stateless and pure w.r.t. its inputs: given the same
// signals it returns the same ranked list. That makes it trivial to
// cache on the client (react-query) and to feed into the Rich Exam
// Context that every AI prompt inherits.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type RecommendationKind =
  | "study_notes"
  | "flashcards"
  | "mind_map"
  | "pyq_practice"
  | "ai_practice"
  | "chapter_quiz"
  | "mini_mock"
  | "full_mock"
  | "revision"
  | "ask_raman"
  | "continue_session"
  | "increase_difficulty"
  | "reduce_difficulty"
  | "planner_update"
  | "daily_mission";

export type Recommendation = {
  id: string;
  kind: RecommendationKind;
  title: string;
  reason: string;              // human-readable "why this?"
  benefit: string;             // expected impact copy
  estimated_minutes: number;
  priority: 1 | 2 | 3;         // 1 = highest
  impact_score: number;        // 0..100 for internal ranking
  cta: { label: string; to: string };
  topic?: { title: string; subject: string | null; chapter: string | null } | null;
};

type TopicRow = {
  concept_id: string; slug: string | null; title: string;
  subject: string | null; chapter: string | null;
  mastery: number | null; status: string | null; attempts: number | null;
  last_practiced_at?: string | null;
};

type Snapshot = {
  overall_accuracy: number;
  pyq: { sessions: number; accuracy: number };
  quiz: { attempts: number; accuracy: number };
  exam_readiness: number;
  streak: { current: number; longest: number };
  study_time: { today_minutes: number; week_minutes: number };
  mastery: { mastered: number; progressing: number; weak: number; active_concepts: number; avg_score: number };
};

function daysSince(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (!isFinite(t)) return null;
  return Math.floor((Date.now() - t) / (24 * 60 * 60 * 1000));
}

export const getRecommendations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Recommendation[]> => {
    const sb = context.supabase;

    const [snapRes, weakRes, strongRes] = await Promise.all([
      sb.rpc("get_performance_snapshot" as never, {} as never),
      sb.rpc("get_weak_topics" as never, { _limit: 5 } as never),
      sb.rpc("get_strong_topics" as never, { _limit: 5 } as never),
    ]);

    const snap = (snapRes.data ?? {}) as Snapshot;
    const weak = ((weakRes.data ?? []) as TopicRow[]).filter(Boolean);
    const strong = ((strongRes.data ?? []) as TopicRow[]).filter(Boolean);

    const readiness = Math.round(snap?.exam_readiness ?? 0);
    const streak = snap?.streak?.current ?? 0;
    const todayMin = snap?.study_time?.today_minutes ?? 0;
    const totalActive = snap?.mastery?.active_concepts ?? 0;

    const out: Recommendation[] = [];
    const push = (r: Omit<Recommendation, "id"> & { id?: string }) =>
      out.push({ id: r.id ?? `${r.kind}-${out.length}`, ...r });

    // 1) Weakest topic → notes + PYQs + flashcards
    const w0 = weak[0];
    if (w0) {
      const acc = Math.round((w0.mastery ?? 0) * 100);
      const stale = daysSince(w0.last_practiced_at ?? null);
      const staleBit = stale != null && stale >= 7 ? ` and hasn't been touched in ${stale} days` : "";
      push({
        kind: "study_notes",
        title: `Revise notes on ${w0.title}`,
        reason: `Your mastery on ${w0.title} is ${acc}%${staleBit}. Refreshing the core ideas is the fastest way to unblock this topic.`,
        benefit: "Rebuilds the concept before more practice sticks.",
        estimated_minutes: 10,
        priority: 1,
        impact_score: 95,
        topic: { title: w0.title, subject: w0.subject, chapter: w0.chapter },
        cta: { label: "Open notes", to: "/notes/workspace" },
      });
      push({
        kind: "pyq_practice",
        title: `Solve 10 PYQs on ${w0.chapter || w0.title}`,
        reason: `Recent accuracy on ${w0.title} is ${acc}%. PYQs on this chapter will directly improve your exam readiness.`,
        benefit: `Expected readiness lift: ~${Math.min(4, Math.max(1, Math.round((60 - acc) / 15)))}%.`,
        estimated_minutes: 15,
        priority: 1,
        impact_score: 92,
        topic: { title: w0.title, subject: w0.subject, chapter: w0.chapter },
        cta: { label: "Start PYQ session", to: "/pyqs" },
      });
      push({
        kind: "flashcards",
        title: `Review flashcards on ${w0.title}`,
        reason: `Spaced review is the highest-yield 5 minutes you can spend on a weak topic.`,
        benefit: "Locks in the fixes from your notes.",
        estimated_minutes: 5,
        priority: 2,
        impact_score: 78,
        topic: { title: w0.title, subject: w0.subject, chapter: w0.chapter },
        cta: { label: "Open flashcards", to: "/ai/flashcards-studio" },
      });
    }

    // 2) Second weak topic → Ask Raman + mini quiz
    const w1 = weak[1];
    if (w1) {
      push({
        kind: "ask_raman",
        title: `Ask Raman about ${w1.title}`,
        reason: `${w1.title} is your second weakest topic (mastery ${Math.round((w1.mastery ?? 0) * 100)}%). A 3-minute tutor session usually clears the blocker.`,
        benefit: "One-on-one clarification, tailored to your gaps.",
        estimated_minutes: 5,
        priority: 2,
        impact_score: 74,
        topic: { title: w1.title, subject: w1.subject, chapter: w1.chapter },
        cta: { label: "Chat with Raman", to: "/ai/nova" },
      });
    }

    // 3) Stale-topic revision
    const stale = weak.find((t) => {
      const d = daysSince(t.last_practiced_at ?? null);
      return d != null && d >= 14;
    });
    if (stale) {
      const days = daysSince(stale.last_practiced_at ?? null) ?? 0;
      push({
        kind: "revision",
        title: `Quick revision: ${stale.title}`,
        reason: `You last practised ${stale.title} ${days} days ago — the forgetting curve is working against you.`,
        benefit: "Restores recall before it decays further.",
        estimated_minutes: 8,
        priority: 2,
        impact_score: 70,
        topic: { title: stale.title, subject: stale.subject, chapter: stale.chapter },
        cta: { label: "Revise now", to: "/ai/flashcards-studio" },
      });
    }

    // 4) Readiness-based next step
    if (readiness >= 70 && strong.length >= 2) {
      push({
        kind: "mini_mock",
        title: "Attempt a mini mock (25 questions)",
        reason: `Your readiness is ${readiness}% with several strong topics. Time to test under exam-like pressure.`,
        benefit: "Turns knowledge into exam-day performance.",
        estimated_minutes: 30,
        priority: 1,
        impact_score: 88,
        cta: { label: "Start mini mock", to: "/ai/mock-tests" },
      });
    } else if (readiness >= 40 && totalActive >= 3) {
      push({
        kind: "chapter_quiz",
        title: "Take a chapter quiz",
        reason: `Readiness at ${readiness}%. A focused quiz will build accuracy under time pressure.`,
        benefit: "Cheap, fast signal on where you stand.",
        estimated_minutes: 12,
        priority: 2,
        impact_score: 72,
        cta: { label: "Generate quiz", to: "/ai/quiz-studio" },
      });
    } else if (totalActive === 0) {
      push({
        kind: "pyq_practice",
        title: "Start your first PYQ session",
        reason: "You have no mastery data yet. A short PYQ session unlocks personalized recommendations across the app.",
        benefit: "Bootstraps the recommendation engine for you.",
        estimated_minutes: 10,
        priority: 1,
        impact_score: 90,
        cta: { label: "Start now", to: "/pyqs" },
      });
    }

    // 5) Strong-topic push (harder difficulty)
    const s0 = strong[0];
    if (s0 && readiness >= 55) {
      push({
        kind: "increase_difficulty",
        title: `Push into harder ${s0.title} problems`,
        reason: `You're at ${Math.round((s0.mastery ?? 0) * 100)}% on ${s0.title}. The next gain comes from harder problems, not repeats.`,
        benefit: "Converts a strong topic into a scoring topic.",
        estimated_minutes: 15,
        priority: 3,
        impact_score: 60,
        topic: { title: s0.title, subject: s0.subject, chapter: s0.chapter },
        cta: { label: "Hard PYQs", to: "/pyqs" },
      });
    }

    // 6) Consistency nudge
    if (streak === 0 && todayMin < 10) {
      push({
        kind: "daily_mission",
        title: "Start today's daily mission",
        reason: "You haven't studied yet today. A 10-minute mission keeps your streak alive.",
        benefit: "Consistency is the single strongest predictor of exam success.",
        estimated_minutes: 10,
        priority: 2,
        impact_score: 68,
        cta: { label: "Open planner", to: "/ai/study-planner" },
      });
    } else if (streak >= 5 && readiness >= 65) {
      push({
        kind: "planner_update",
        title: "Refresh your study plan",
        reason: `You're on a ${streak}-day streak with readiness at ${readiness}%. Recalibrating your plan compounds this momentum.`,
        benefit: "Keeps the next week aimed at your real weak spots.",
        estimated_minutes: 5,
        priority: 3,
        impact_score: 55,
        cta: { label: "Update plan", to: "/ai/study-planner" },
      });
    }

    // Dedupe by kind+topic and cap at 5, ranked by (priority asc, impact desc).
    const seen = new Set<string>();
    const deduped = out.filter((r) => {
      const key = `${r.kind}:${r.topic?.title ?? ""}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    deduped.sort((a, b) => a.priority - b.priority || b.impact_score - a.impact_score);
    return deduped.slice(0, 5);
  });
