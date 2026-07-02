// Learning Engine — Anusandhan's single source of truth for every learner's
// journey. Every meaningful learning action calls `recordLearningEvent()`;
// personalization (missions, challenges, weak/strong topics, momentum, etc.)
// derives from those events.
//
// Design goals:
//   - Fire-and-forget writes from anywhere in the app (never blocks UI).
//   - Cached summary in `learner_stats` so dashboard reads stay O(1).
//   - Deterministic, per-student daily generation so mission/challenges are
//     unique to each learner AND stable across the same day (a refresh does
//     not regenerate a different mission at noon).
//   - Zero coupling to any specific module — any future feature can plug in.

import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
import { useCallback, useEffect, useState } from "react";

// -------------------------------------------------------------------------
// Types
// -------------------------------------------------------------------------

export type LearningEventType =
  | "raman_message"
  | "doubt_solved"
  | "note_created"
  | "note_read"
  | "pdf_uploaded"
  | "quiz_attempted"
  | "quiz_scored"
  | "flashcard_reviewed"
  | "mindmap_created"
  | "infographic_created"
  | "planner_task_completed"
  | "mission_completed"
  | "mission_task_completed"
  | "challenge_completed"
  | "mock_test_attempted"
  | "bookmark_added"
  | "revision_session";

export type LearningEventInput = {
  event_type: LearningEventType | string;
  source?: string;
  subject?: string | null;
  topic?: string | null;
  score?: number | null;
  duration_seconds?: number | null;
  metadata?: Record<string, unknown>;
  occurred_at?: string;
};

export type LearnerStats = Database["public"]["Tables"]["learner_stats"]["Row"];
export type DailyMission = Database["public"]["Tables"]["daily_missions"]["Row"];
export type DailyAiChallenge =
  Database["public"]["Tables"]["user_daily_ai_challenges"]["Row"];

export type MissionTask = {
  id: string;
  label: string;
  type: LearningEventType | string;
  target: number;
  progress: number;
  done: boolean;
  subject?: string | null;
  topic?: string | null;
};

// -------------------------------------------------------------------------
// Event recording
// -------------------------------------------------------------------------

/**
 * Fire-and-forget event recorder. Silently no-ops if the user is signed out
 * so callers can sprinkle it anywhere without try/catch.
 */
export async function recordLearningEvent(input: LearningEventInput): Promise<void> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("learning_events").insert({
      user_id: user.id,
      event_type: input.event_type,
      source: input.source ?? null,
      subject: input.subject ?? null,
      topic: input.topic ?? null,
      score: input.score ?? null,
      duration_seconds: input.duration_seconds ?? null,
      metadata: (input.metadata ?? {}) as Json,
      occurred_at: input.occurred_at ?? new Date().toISOString(),
    });
  } catch (err) {
    // Learning engine writes must never crash the calling flow.
    if (typeof console !== "undefined") console.debug("[learning-engine] event failed", err);
  }
}

// -------------------------------------------------------------------------
// Learner stats — computed from events + quiz attempts
// -------------------------------------------------------------------------

const HOUR_BUCKETS = [
  { key: "early_morning", label: "Early morning", from: 4, to: 8 },
  { key: "morning", label: "Morning", from: 8, to: 12 },
  { key: "afternoon", label: "Afternoon", from: 12, to: 17 },
  { key: "evening", label: "Evening", from: 17, to: 21 },
  { key: "night", label: "Night", from: 21, to: 28 }, // wraps midnight
];

function bucketForHour(h: number): string {
  for (const b of HOUR_BUCKETS) {
    const hr = h < 4 ? h + 24 : h;
    if (hr >= b.from && hr < b.to) return b.key;
  }
  return "morning";
}

export type ComputedStats = {
  weak_topics: string[];
  strong_topics: string[];
  subject_mastery: Record<string, number>;
  revision_health: number;
  study_consistency: number;
  preferred_time_of_day: string;
  preferred_learning_style: string;
  learning_momentum: number;
  recommended_next_topic: string | null;
  ai_confidence_score: number;
};

/**
 * Recomputes the learner profile from recent events + quiz attempts and
 * upserts the summary. Cheap enough to run on dashboard load; heavier
 * background jobs can call the same function on a schedule later.
 */
export async function refreshLearnerStats(): Promise<LearnerStats | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const since = new Date();
  since.setDate(since.getDate() - 30);

  const [{ data: events }, { data: quizAttempts }] = await Promise.all([
    supabase
      .from("learning_events")
      .select("event_type, subject, topic, score, occurred_at, duration_seconds, metadata")
      .eq("user_id", user.id)
      .gte("occurred_at", since.toISOString())
      .order("occurred_at", { ascending: false })
      .limit(500),
    supabase
      .from("quiz_attempts")
      .select("score, correct_count, total_count, created_at, quiz_id")
      .eq("user_id", user.id)
      .gte("created_at", since.toISOString())
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const evs = events ?? [];
  const attempts = quizAttempts ?? [];

  // Subject mastery: 0..1 based on quiz score ratio + note/flashcard volume.
  const bySubject = new Map<string, { correct: number; total: number; volume: number }>();
  for (const a of attempts) {
    const subj = "General"; // quiz_attempts has no subject; can be joined later.
    const b = bySubject.get(subj) ?? { correct: 0, total: 0, volume: 0 };
    b.correct += a.correct_count ?? 0;
    b.total += a.total_count ?? 0;
    bySubject.set(subj, b);
  }
  for (const e of evs) {
    if (!e.subject) continue;
    const b = bySubject.get(e.subject) ?? { correct: 0, total: 0, volume: 0 };
    b.volume += 1;
    if (typeof e.score === "number") {
      b.correct += Math.round(e.score);
      b.total += 100;
    }
    bySubject.set(e.subject, b);
  }
  const subject_mastery: Record<string, number> = {};
  for (const [k, v] of bySubject) {
    const ratio = v.total > 0 ? v.correct / v.total : 0;
    const volumeBoost = Math.min(0.2, v.volume / 100);
    subject_mastery[k] = Number(Math.max(0, Math.min(1, ratio + volumeBoost)).toFixed(3));
  }

  // Weak / strong topics (by score on topic-tagged events).
  const byTopic = new Map<string, { sum: number; n: number }>();
  for (const e of evs) {
    if (!e.topic || typeof e.score !== "number") continue;
    const t = byTopic.get(e.topic) ?? { sum: 0, n: 0 };
    t.sum += e.score;
    t.n += 1;
    byTopic.set(e.topic, t);
  }
  const topicScores = Array.from(byTopic.entries()).map(([topic, v]) => ({
    topic,
    avg: v.sum / v.n,
    n: v.n,
  }));
  const weak_topics = topicScores
    .filter((t) => t.avg < 60 && t.n >= 2)
    .sort((a, b) => a.avg - b.avg)
    .slice(0, 5)
    .map((t) => t.topic);
  const strong_topics = topicScores
    .filter((t) => t.avg >= 80 && t.n >= 2)
    .sort((a, b) => b.avg - a.avg)
    .slice(0, 5)
    .map((t) => t.topic);

  // Study consistency — days-active in last 14 days / 14.
  const activeDays = new Set<string>();
  const twoWeeks = new Date();
  twoWeeks.setDate(twoWeeks.getDate() - 14);
  for (const e of evs) {
    const d = new Date(e.occurred_at);
    if (d >= twoWeeks) activeDays.add(d.toISOString().slice(0, 10));
  }
  const study_consistency = Number((activeDays.size / 14).toFixed(3));

  // Preferred time-of-day.
  const buckets = new Map<string, number>();
  for (const e of evs) {
    const h = new Date(e.occurred_at).getHours();
    const k = bucketForHour(h);
    buckets.set(k, (buckets.get(k) ?? 0) + 1);
  }
  const preferred_time_of_day =
    Array.from(buckets.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "morning";

  // Preferred learning style — dominant event family.
  const styleCounts: Record<string, number> = {
    reading: 0,
    practice: 0,
    conversational: 0,
    visual: 0,
  };
  for (const e of evs) {
    if (e.event_type === "note_read" || e.event_type === "note_created") styleCounts.reading++;
    else if (e.event_type === "quiz_attempted" || e.event_type === "flashcard_reviewed") styleCounts.practice++;
    else if (e.event_type === "raman_message" || e.event_type === "doubt_solved") styleCounts.conversational++;
    else if (e.event_type === "mindmap_created" || e.event_type === "infographic_created") styleCounts.visual++;
  }
  const preferred_learning_style =
    Object.entries(styleCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "reading";

  // Learning momentum: exponential decay weighted count over last 7 days / 20.
  const now = Date.now();
  let momentum = 0;
  for (const e of evs) {
    const ageDays = (now - new Date(e.occurred_at).getTime()) / 86_400_000;
    if (ageDays > 7) continue;
    momentum += Math.exp(-ageDays / 3);
  }
  const learning_momentum = Number(Math.min(1, momentum / 20).toFixed(3));

  // Revision health: fraction of last-14d that touched an older topic.
  const revisionCount = evs.filter(
    (e) => e.event_type === "revision_session" || e.event_type === "flashcard_reviewed",
  ).length;
  const revision_health = Number(Math.min(1, revisionCount / 20).toFixed(3));

  // Recommended next topic: weakest topic, else most recent subject.
  const recommended_next_topic =
    weak_topics[0] ??
    evs.find((e) => e.topic)?.topic ??
    evs.find((e) => e.subject)?.subject ??
    null;

  // AI confidence: how much data we have to personalize with (0..1).
  const ai_confidence_score = Number(
    Math.min(1, evs.length / 50 + attempts.length / 20).toFixed(3),
  );

  const computed: ComputedStats = {
    weak_topics,
    strong_topics,
    subject_mastery,
    revision_health,
    study_consistency,
    preferred_time_of_day,
    preferred_learning_style,
    learning_momentum,
    recommended_next_topic,
    ai_confidence_score,
  };

  const { data: upserted, error } = await supabase
    .from("learner_stats")
    .upsert(
      {
        user_id: user.id,
        weak_topics: computed.weak_topics as unknown as Json,
        strong_topics: computed.strong_topics as unknown as Json,
        subject_mastery: computed.subject_mastery as unknown as Json,
        revision_health: computed.revision_health,
        study_consistency: computed.study_consistency,
        preferred_time_of_day: computed.preferred_time_of_day,
        preferred_learning_style: computed.preferred_learning_style,
        learning_momentum: computed.learning_momentum,
        recommended_next_topic: computed.recommended_next_topic,
        ai_confidence_score: computed.ai_confidence_score,
        last_computed_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    )
    .select()
    .single();

  if (error) {
    console.debug("[learning-engine] stats upsert failed", error);
    return null;
  }
  return upserted;
}

export async function getLearnerStats(): Promise<LearnerStats | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("learner_stats")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();
  return data ?? null;
}

// -------------------------------------------------------------------------
// Personalized daily mission
// -------------------------------------------------------------------------

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

/** Deterministic seed derived from user + date, so the "AI" pick is stable
 *  for one day but unique per learner. */
function seededPick<T>(arr: T[], seed: string, salt = 0): T {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const idx = Math.abs(h) % arr.length;
  return arr[idx];
}

type MissionBlueprint = {
  title: string;
  summary: string;
  tasks: Array<Omit<MissionTask, "progress" | "done">>;
  estimated_minutes: number;
  difficulty: "easy" | "medium" | "hard";
};

function buildMissionBlueprint(stats: LearnerStats | null, seed: string): MissionBlueprint {
  const weak = (stats?.weak_topics as string[] | null) ?? [];
  const momentum = Number(stats?.learning_momentum ?? 0);
  const style = stats?.preferred_learning_style ?? "reading";
  const focusTopic = weak[0] ?? stats?.recommended_next_topic ?? null;

  const difficulty: MissionBlueprint["difficulty"] =
    momentum > 0.6 ? "hard" : momentum > 0.25 ? "medium" : "easy";

  const quizCount = difficulty === "hard" ? 15 : difficulty === "medium" ? 10 : 5;
  const flashcardCount = difficulty === "hard" ? 20 : difficulty === "medium" ? 12 : 8;
  const readMinutes = difficulty === "hard" ? 25 : 15;

  const title = focusTopic
    ? `Sharpen ${focusTopic}`
    : seededPick(
        [
          "Build today's momentum",
          "Turn one concept into mastery",
          "Practice + review sprint",
          "Learn something new today",
        ],
        seed,
      );

  const summary = focusTopic
    ? `A personalized ${difficulty} mission focused on ${focusTopic}, based on your recent activity.`
    : `A ${difficulty} mission to keep your learning streak alive.`;

  const tasks: MissionBlueprint["tasks"] = [];
  if (style === "practice" || style === "reading") {
    tasks.push({
      id: "quiz",
      label: `Attempt a ${quizCount}-question quiz${focusTopic ? ` on ${focusTopic}` : ""}`,
      type: "quiz_attempted",
      target: 1,
      topic: focusTopic,
    });
  }
  tasks.push({
    id: "flashcards",
    label: `Review ${flashcardCount} flashcards`,
    type: "flashcard_reviewed",
    target: flashcardCount,
    topic: focusTopic,
  });
  if (style === "reading" || style === "conversational") {
    tasks.push({
      id: "notes",
      label: focusTopic
        ? `Read AI notes on ${focusTopic} for ${readMinutes} min`
        : `Read AI notes for ${readMinutes} min`,
      type: "note_read",
      target: 1,
      topic: focusTopic,
    });
  }
  if (style === "conversational") {
    tasks.push({
      id: "tutor",
      label: focusTopic
        ? `Ask Raman 3 questions about ${focusTopic}`
        : `Have a 3-message chat with Raman`,
      type: "raman_message",
      target: 3,
      topic: focusTopic,
    });
  }
  if (style === "visual") {
    tasks.push({
      id: "mindmap",
      label: focusTopic ? `Create a mind map for ${focusTopic}` : `Create a mind map`,
      type: "mindmap_created",
      target: 1,
      topic: focusTopic,
    });
  }

  return {
    title,
    summary,
    tasks,
    estimated_minutes: 15 + tasks.length * 5,
    difficulty,
  };
}

export async function ensureTodaysMission(): Promise<DailyMission | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const date = todayISO();

  const { data: existing } = await supabase
    .from("daily_missions")
    .select("*")
    .eq("user_id", user.id)
    .eq("mission_date", date)
    .maybeSingle();
  if (existing) return existing;

  const stats = (await getLearnerStats()) ?? (await refreshLearnerStats());
  const bp = buildMissionBlueprint(stats, `${user.id}:${date}`);

  const tasks: MissionTask[] = bp.tasks.map((t) => ({
    ...t,
    progress: 0,
    done: false,
  }));

  const { data, error } = await supabase
    .from("daily_missions")
    .insert({
      user_id: user.id,
      mission_date: date,
      title: bp.title,
      summary: bp.summary,
      tasks: tasks as unknown as Json,
      estimated_minutes: bp.estimated_minutes,
      difficulty: bp.difficulty,
      generated_by: "engine-v1",
    })
    .select()
    .single();

  if (error) {
    console.debug("[learning-engine] mission insert failed", error);
    return null;
  }
  return data;
}

/**
 * Re-evaluates today's mission task progress against recent events and
 * persists updates. Call after any meaningful event, or when the mission
 * card is viewed.
 */
export async function syncMissionProgress(): Promise<DailyMission | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const date = todayISO();
  const mission = await supabase
    .from("daily_missions")
    .select("*")
    .eq("user_id", user.id)
    .eq("mission_date", date)
    .maybeSingle();
  if (!mission.data) return null;

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const { data: todaysEvents } = await supabase
    .from("learning_events")
    .select("event_type, topic, occurred_at")
    .eq("user_id", user.id)
    .gte("occurred_at", startOfDay.toISOString());

  const tasks = (mission.data.tasks as unknown as MissionTask[]) ?? [];
  let changed = false;
  const updated: MissionTask[] = tasks.map((t) => {
    const matching = (todaysEvents ?? []).filter(
      (e) => e.event_type === t.type && (!t.topic || e.topic === t.topic),
    ).length;
    const progress = Math.min(matching, t.target);
    const done = progress >= t.target;
    if (progress !== t.progress || done !== t.done) changed = true;
    return { ...t, progress, done };
  });

  const allDone = updated.length > 0 && updated.every((t) => t.done);
  if (!changed && !allDone) return mission.data;

  const { data } = await supabase
    .from("daily_missions")
    .update({
      tasks: updated as unknown as Json,
      status: allDone ? "completed" : mission.data.status,
      completed_at: allDone && !mission.data.completed_at ? new Date().toISOString() : mission.data.completed_at,
    })
    .eq("id", mission.data.id)
    .select()
    .single();

  if (allDone && !mission.data.completed_at) {
    await recordLearningEvent({
      event_type: "mission_completed",
      source: "learning-engine",
      metadata: { mission_id: mission.data.id, date },
    });
  }

  return data ?? mission.data;
}

// -------------------------------------------------------------------------
// Personalized AI daily challenges
// -------------------------------------------------------------------------

type ChallengeBlueprint = {
  challenge_type: string;
  title: string;
  description: string;
  target_value: number;
  xp_reward: number;
};

function buildChallengeBlueprints(
  stats: LearnerStats | null,
  seed: string,
): ChallengeBlueprint[] {
  const weak = (stats?.weak_topics as string[] | null) ?? [];
  const focus = weak[0] ?? stats?.recommended_next_topic ?? null;

  const pool: ChallengeBlueprint[] = [
    {
      challenge_type: "quiz",
      title: focus ? `Quiz sprint: ${focus}` : "Quiz sprint",
      description: focus
        ? `Attempt one quiz on ${focus} today.`
        : "Attempt one quiz today.",
      target_value: 1,
      xp_reward: 40,
    },
    {
      challenge_type: "flashcards",
      title: "Flashcard warm-up",
      description: "Review 10 flashcards today.",
      target_value: 10,
      xp_reward: 25,
    },
    {
      challenge_type: "revision",
      title: focus ? `Revise ${focus}` : "Revision round",
      description: focus
        ? `Spend a revision session on ${focus}.`
        : "Complete a revision session.",
      target_value: 1,
      xp_reward: 30,
    },
    {
      challenge_type: "reading",
      title: "Reading goal",
      description: "Read AI notes for 10 minutes.",
      target_value: 1,
      xp_reward: 20,
    },
    {
      challenge_type: "practice",
      title: "Practice problems",
      description: "Solve 5 practice problems.",
      target_value: 5,
      xp_reward: 35,
    },
    {
      challenge_type: "mini_mock",
      title: "Mini mock test",
      description: "Attempt a 10-question mock.",
      target_value: 1,
      xp_reward: 50,
    },
    {
      challenge_type: "tutor",
      title: focus ? `Ask Raman about ${focus}` : "Chat with Raman",
      description: focus
        ? `Have a 3-message chat with Raman about ${focus}.`
        : "Have a 3-message chat with Raman.",
      target_value: 3,
      xp_reward: 25,
    },
  ];

  // Deterministically pick 3 unique challenges seeded by user+date.
  const picked: ChallengeBlueprint[] = [];
  const used = new Set<number>();
  for (let salt = 0; picked.length < 3 && salt < 50; salt++) {
    const idx = Math.abs(hash(`${seed}:${salt}`)) % pool.length;
    if (used.has(idx)) continue;
    used.add(idx);
    picked.push(pool[idx]);
  }
  return picked;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h;
}

export async function ensureTodaysAiChallenges(): Promise<DailyAiChallenge[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  const date = todayISO();

  const { data: existing } = await supabase
    .from("user_daily_ai_challenges")
    .select("*")
    .eq("user_id", user.id)
    .eq("challenge_date", date)
    .order("created_at", { ascending: true });
  if (existing && existing.length > 0) return existing;

  const stats = (await getLearnerStats()) ?? (await refreshLearnerStats());
  const bps = buildChallengeBlueprints(stats, `${user.id}:${date}`);
  const rows = bps.map((b) => ({
    user_id: user.id,
    challenge_date: date,
    challenge_type: b.challenge_type,
    title: b.title,
    description: b.description,
    target_value: b.target_value,
    xp_reward: b.xp_reward,
  }));
  const { data } = await supabase
    .from("user_daily_ai_challenges")
    .insert(rows)
    .select();
  return data ?? [];
}

/**
 * Increments today's AI challenge progress for the given challenge_type
 * based on a matching learning event. Idempotent-ish: caps at target_value.
 */
export async function bumpChallengeProgress(challengeType: string, delta = 1): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const date = todayISO();
  const { data: rows } = await supabase
    .from("user_daily_ai_challenges")
    .select("*")
    .eq("user_id", user.id)
    .eq("challenge_date", date)
    .eq("challenge_type", challengeType);
  for (const c of rows ?? []) {
    if (c.completed_at) continue;
    const progress = Math.min(c.target_value, c.progress + delta);
    const completed = progress >= c.target_value;
    await supabase
      .from("user_daily_ai_challenges")
      .update({
        progress,
        completed_at: completed ? new Date().toISOString() : null,
      })
      .eq("id", c.id);
    if (completed) {
      await recordLearningEvent({
        event_type: "challenge_completed",
        source: "learning-engine",
        metadata: { challenge_id: c.id, challenge_type: challengeType, xp: c.xp_reward },
      });
    }
  }
}

// -------------------------------------------------------------------------
// React hook
// -------------------------------------------------------------------------

export function useLearningEngine() {
  const [stats, setStats] = useState<LearnerStats | null>(null);
  const [mission, setMission] = useState<DailyMission | null>(null);
  const [challenges, setChallenges] = useState<DailyAiChallenge[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [s, m, c] = await Promise.all([
        refreshLearnerStats(),
        ensureTodaysMission().then(() => syncMissionProgress()),
        ensureTodaysAiChallenges(),
      ]);
      setStats(s);
      setMission(m);
      setChallenges(c);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { stats, mission, challenges, loading, refresh, recordEvent: recordLearningEvent };
}
