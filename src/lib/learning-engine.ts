// Learning Engine — Anusandhan's single source of truth for every learner's
// journey. Every meaningful learning action calls `recordLearningEvent()`;
// personalization (missions, challenges, weak/strong topics, momentum,
// recommendations) derives from those events.
//
// Design goals:
//   - Fire-and-forget writes from anywhere (never blocks UI).
//   - Cached summary in `learner_stats` so dashboard reads stay O(1).
//   - Deterministic per-student daily generation for mission/challenges.
//   - Sessions group related events for richer analysis (productivity,
//     focus, interruptions).
//   - Extensible: new modules plug in with only `recordLearningEvent(...)`.
//     No schema changes required — arbitrary fields land in `metadata`.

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
  subtopic?: string | null;
  difficulty?: string | null;
  score?: number | null;
  accuracy?: number | null;
  confidence?: number | null;
  completion_percentage?: number | null;
  duration_seconds?: number | null;
  device_type?: string | null;
  session_id?: string | null;
  metadata?: Record<string, unknown>;
  occurred_at?: string;
};

export type LearnerStats = Database["public"]["Tables"]["learner_stats"]["Row"];
export type DailyMission = Database["public"]["Tables"]["daily_missions"]["Row"];
export type DailyAiChallenge =
  Database["public"]["Tables"]["user_daily_ai_challenges"]["Row"];
export type LearningSession =
  Database["public"]["Tables"]["learning_sessions"]["Row"];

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
// Device + session helpers
// -------------------------------------------------------------------------

const SESSION_KEY = "anusandhan.learning-session";
const SESSION_IDLE_MS = 20 * 60 * 1000; // 20 min → new session

function detectDevice(): string {
  if (typeof window === "undefined") return "unknown";
  const w = window.innerWidth;
  if (w < 640) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}

type SessionCache = { id: string; startedAt: string; lastEventAt: string };

function readSessionCache(): SessionCache | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SessionCache) : null;
  } catch {
    return null;
  }
}
function writeSessionCache(v: SessionCache | null) {
  if (typeof window === "undefined") return;
  if (!v) localStorage.removeItem(SESSION_KEY);
  else localStorage.setItem(SESSION_KEY, JSON.stringify(v));
}

/** Ensures an open session exists (creates a new one after idle, otherwise
 *  extends the current one). Returns the session id. */
async function ensureActiveSession(userId: string): Promise<string | null> {
  try {
    const now = Date.now();
    const cache = readSessionCache();
    if (cache) {
      const idle = now - new Date(cache.lastEventAt).getTime();
      if (idle < SESSION_IDLE_MS) {
        writeSessionCache({ ...cache, lastEventAt: new Date(now).toISOString() });
        return cache.id;
      }
      // Close the previous session before opening a new one.
      await closeSession(cache.id);
    }
    const { data, error } = await supabase
      .from("learning_sessions")
      .insert({
        user_id: userId,
        started_at: new Date(now).toISOString(),
        device_type: detectDevice(),
      })
      .select()
      .single();
    if (error || !data) return null;
    writeSessionCache({
      id: data.id,
      startedAt: data.started_at,
      lastEventAt: new Date(now).toISOString(),
    });
    return data.id;
  } catch {
    return null;
  }
}

async function closeSession(sessionId: string): Promise<void> {
  try {
    const { data: events } = await supabase
      .from("learning_events")
      .select("event_type, subject, duration_seconds, completion_percentage, accuracy")
      .eq("session_id", sessionId);
    const rows = events ?? [];
    const eventCount = rows.length;
    const duration = rows.reduce((s, e) => s + (e.duration_seconds ?? 0), 0);
    const subjects = Array.from(new Set(rows.map((e) => e.subject).filter(Boolean)));
    const completions = rows
      .map((e) => e.completion_percentage)
      .filter((v): v is number => typeof v === "number");
    const accuracies = rows
      .map((e) => e.accuracy)
      .filter((v): v is number => typeof v === "number");
    const completionRate = completions.length
      ? completions.reduce((a, b) => a + b, 0) / completions.length / 100
      : null;
    const focusScore = eventCount > 0 && duration > 0 ? Math.min(1, eventCount / (duration / 300)) : null;
    const productivity = accuracies.length
      ? Math.min(1, accuracies.reduce((a, b) => a + b, 0) / accuracies.length / 100)
      : completionRate;
    await supabase
      .from("learning_sessions")
      .update({
        ended_at: new Date().toISOString(),
        duration_seconds: duration || null,
        event_count: eventCount,
        subjects: subjects as unknown as Json,
        completion_rate: completionRate,
        focus_score: focusScore,
        productivity_score: productivity,
      })
      .eq("id", sessionId);
  } catch {
    /* swallow */
  }
}

export async function endCurrentSession(): Promise<void> {
  const cache = readSessionCache();
  if (!cache) return;
  await closeSession(cache.id);
  writeSessionCache(null);
}

// -------------------------------------------------------------------------
// Event recording
// -------------------------------------------------------------------------

/**
 * Fire-and-forget event recorder. Silently no-ops if the user is signed out
 * so callers can sprinkle it anywhere without try/catch.
 *
 * Extensible: any extra fields the caller wants to track live in
 * `metadata` — no schema migration needed for new modules.
 */
export async function recordLearningEvent(input: LearningEventInput): Promise<void> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const sessionId = input.session_id ?? (await ensureActiveSession(user.id));
    await supabase.from("learning_events").insert({
      user_id: user.id,
      event_type: input.event_type,
      source: input.source ?? null,
      subject: input.subject ?? null,
      topic: input.topic ?? null,
      subtopic: input.subtopic ?? null,
      difficulty: input.difficulty ?? null,
      score: input.score ?? null,
      accuracy: input.accuracy ?? null,
      confidence: input.confidence ?? null,
      completion_percentage: input.completion_percentage ?? null,
      duration_seconds: input.duration_seconds ?? null,
      device_type: input.device_type ?? detectDevice(),
      session_id: sessionId,
      metadata: (input.metadata ?? {}) as Json,
      occurred_at: input.occurred_at ?? new Date().toISOString(),
    });
  } catch (err) {
    if (typeof console !== "undefined") console.debug("[learning-engine] event failed", err);
  }
}

// -------------------------------------------------------------------------
// Learner stats — computed from events + quiz attempts + sessions
// -------------------------------------------------------------------------

const HOUR_BUCKETS = [
  { key: "early_morning", from: 4, to: 8 },
  { key: "morning", from: 8, to: 12 },
  { key: "afternoon", from: 12, to: 17 },
  { key: "evening", from: 17, to: 21 },
  { key: "night", from: 21, to: 28 },
];

function bucketForHour(h: number): string {
  for (const b of HOUR_BUCKETS) {
    const hr = h < 4 ? h + 24 : h;
    if (hr >= b.from && hr < b.to) return b.key;
  }
  return "morning";
}

function trendBuckets(
  values: Array<{ at: string; value: number }>,
  days = 14,
): Array<{ date: string; value: number }> {
  const buckets = new Map<string, { sum: number; n: number }>();
  const cutoff = Date.now() - days * 86_400_000;
  for (const v of values) {
    const t = new Date(v.at).getTime();
    if (t < cutoff) continue;
    const day = new Date(t).toISOString().slice(0, 10);
    const b = buckets.get(day) ?? { sum: 0, n: 0 };
    b.sum += v.value;
    b.n += 1;
    buckets.set(day, b);
  }
  const out: Array<{ date: string; value: number }> = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
    const b = buckets.get(d);
    out.push({ date: d, value: b ? Number((b.sum / b.n).toFixed(2)) : 0 });
  }
  return out;
}

export async function refreshLearnerStats(): Promise<LearnerStats | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const since = new Date();
  since.setDate(since.getDate() - 30);

  const [{ data: events }, { data: quizAttempts }, { data: sessions }] = await Promise.all([
    supabase
      .from("learning_events")
      .select(
        "event_type, subject, topic, score, accuracy, confidence, completion_percentage, occurred_at, duration_seconds, difficulty",
      )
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
    supabase
      .from("learning_sessions")
      .select("duration_seconds, focus_score, productivity_score, started_at, event_count")
      .eq("user_id", user.id)
      .gte("started_at", since.toISOString())
      .order("started_at", { ascending: false })
      .limit(100),
  ]);

  const evs = events ?? [];
  const attempts = quizAttempts ?? [];
  const sess = sessions ?? [];

  // Subject mastery
  const bySubject = new Map<string, { correct: number; total: number; volume: number }>();
  for (const a of attempts) {
    const subj = "General";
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
    subject_mastery[k] = Number(Math.max(0, Math.min(1, ratio + Math.min(0.2, v.volume / 100))).toFixed(3));
  }

  // Weak / strong topics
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

  // Consistency — days active in last 14 / 14
  const activeDays = new Set<string>();
  const twoWeeks = new Date();
  twoWeeks.setDate(twoWeeks.getDate() - 14);
  for (const e of evs) {
    const d = new Date(e.occurred_at);
    if (d >= twoWeeks) activeDays.add(d.toISOString().slice(0, 10));
  }
  const study_consistency = Number((activeDays.size / 14).toFixed(3));

  // Preferred time-of-day
  const buckets = new Map<string, number>();
  for (const e of evs) {
    const h = new Date(e.occurred_at).getHours();
    const k = bucketForHour(h);
    buckets.set(k, (buckets.get(k) ?? 0) + 1);
  }
  const preferred_time_of_day =
    Array.from(buckets.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "morning";

  // Learning style — dominant event family
  const styleCounts: Record<string, number> = { reading: 0, practice: 0, conversational: 0, visual: 0 };
  for (const e of evs) {
    if (e.event_type === "note_read" || e.event_type === "note_created") styleCounts.reading++;
    else if (e.event_type === "quiz_attempted" || e.event_type === "flashcard_reviewed") styleCounts.practice++;
    else if (e.event_type === "raman_message" || e.event_type === "doubt_solved") styleCounts.conversational++;
    else if (e.event_type === "mindmap_created" || e.event_type === "infographic_created") styleCounts.visual++;
  }
  const preferred_learning_style =
    Object.entries(styleCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "reading";

  // Momentum
  const now = Date.now();
  let momentum = 0;
  for (const e of evs) {
    const ageDays = (now - new Date(e.occurred_at).getTime()) / 86_400_000;
    if (ageDays > 7) continue;
    momentum += Math.exp(-ageDays / 3);
  }
  const learning_momentum = Number(Math.min(1, momentum / 20).toFixed(3));

  // Revision health
  const revisionCount = evs.filter(
    (e) => e.event_type === "revision_session" || e.event_type === "flashcard_reviewed",
  ).length;
  const revision_health = Number(Math.min(1, revisionCount / 20).toFixed(3));

  // Attention span (avg session duration in min, capped)
  const durations = sess.map((s) => s.duration_seconds ?? 0).filter((v) => v > 60);
  const attention_span = durations.length
    ? Number(Math.min(1, durations.reduce((a, b) => a + b, 0) / durations.length / 3600).toFixed(3))
    : null;

  // Learning velocity: events per active day
  const learning_velocity =
    activeDays.size > 0 ? Number(Math.min(1, evs.length / (activeDays.size * 15)).toFixed(3)) : 0;

  // Knowledge retention: flashcard/revision accuracy
  const retention = evs.filter(
    (e) => (e.event_type === "flashcard_reviewed" || e.event_type === "revision_session") && typeof e.score === "number",
  );
  const knowledge_retention = retention.length
    ? Number((retention.reduce((s, e) => s + (e.score ?? 0), 0) / retention.length / 100).toFixed(3))
    : null;

  // Motivation & burnout heuristics
  const last3 = evs.filter((e) => new Date(e.occurred_at).getTime() > now - 3 * 86_400_000).length;
  const prev3 = evs.filter((e) => {
    const t = new Date(e.occurred_at).getTime();
    return t > now - 6 * 86_400_000 && t <= now - 3 * 86_400_000;
  }).length;
  const motivation_level = Number(Math.min(1, (last3 + 5) / (prev3 + 10)).toFixed(3));
  const burnout_risk = last3 > 40 && (attention_span ?? 0) < 0.15 ? 0.7 : last3 > 30 ? 0.4 : 0.1;

  // Exam readiness: blended mastery + consistency + retention
  const masteryAvg = Object.values(subject_mastery).length
    ? Object.values(subject_mastery).reduce((a, b) => a + b, 0) / Object.values(subject_mastery).length
    : 0;
  const exam_readiness = Number(
    Math.min(
      1,
      masteryAvg * 0.5 + study_consistency * 0.25 + (knowledge_retention ?? 0) * 0.25,
    ).toFixed(3),
  );

  // Trends
  const quiz_performance_trend = trendBuckets(
    attempts
      .filter((a) => (a.total_count ?? 0) > 0)
      .map((a) => ({ at: a.created_at, value: ((a.correct_count ?? 0) / (a.total_count || 1)) * 100 })),
  );
  const confidence_trend = trendBuckets(
    evs
      .filter((e) => typeof e.confidence === "number")
      .map((e) => ({ at: e.occurred_at, value: (e.confidence as number) * 100 })),
  );
  const productivity_trend = trendBuckets(
    sess
      .filter((s) => typeof s.productivity_score === "number")
      .map((s) => ({ at: s.started_at, value: (s.productivity_score as number) * 100 })),
  );

  // Confidence
  const ai_confidence_score = Number(
    Math.min(1, evs.length / 50 + attempts.length / 20).toFixed(3),
  );
  const recommendation_confidence = Number(
    Math.min(1, ai_confidence_score * 0.6 + study_consistency * 0.4).toFixed(3),
  );

  const recommended_next_topic =
    weak_topics[0] ?? evs.find((e) => e.topic)?.topic ?? evs.find((e) => e.subject)?.subject ?? null;

  const { data: upserted, error } = await supabase
    .from("learner_stats")
    .upsert(
      {
        user_id: user.id,
        weak_topics: weak_topics as unknown as Json,
        strong_topics: strong_topics as unknown as Json,
        subject_mastery: subject_mastery as unknown as Json,
        revision_health,
        study_consistency,
        preferred_time_of_day,
        preferred_learning_style,
        learning_momentum,
        recommended_next_topic,
        ai_confidence_score,
        attention_span,
        learning_velocity,
        knowledge_retention,
        motivation_level,
        burnout_risk,
        exam_readiness,
        recommendation_confidence,
        quiz_performance_trend: quiz_performance_trend as unknown as Json,
        confidence_trend: confidence_trend as unknown as Json,
        productivity_trend: productivity_trend as unknown as Json,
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
// Daily missions
// -------------------------------------------------------------------------

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h;
}
function seededPick<T>(arr: T[], seed: string, salt = 0): T {
  return arr[Math.abs(hash(`${seed}:${salt}`)) % arr.length];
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
        ["Build today's momentum", "Turn one concept into mastery", "Practice + review sprint", "Learn something new today"],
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
      label: focusTopic ? `Read notes on ${focusTopic} for ${readMinutes} min` : `Read notes for ${readMinutes} min`,
      type: "note_read",
      target: 1,
      topic: focusTopic,
    });
  }
  if (style === "conversational") {
    tasks.push({
      id: "tutor",
      label: focusTopic ? `Ask Raman 3 questions about ${focusTopic}` : `Have a 3-message chat with Raman`,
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
  return { title, summary, tasks, estimated_minutes: 15 + tasks.length * 5, difficulty };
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
  const tasks: MissionTask[] = bp.tasks.map((t) => ({ ...t, progress: 0, done: false }));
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
  if (error) return null;
  return data;
}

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
// AI daily challenges
// -------------------------------------------------------------------------

type ChallengeBlueprint = {
  challenge_type: string;
  title: string;
  description: string;
  target_value: number;
  xp_reward: number;
};

function buildChallengeBlueprints(stats: LearnerStats | null, seed: string): ChallengeBlueprint[] {
  const weak = (stats?.weak_topics as string[] | null) ?? [];
  const focus = weak[0] ?? stats?.recommended_next_topic ?? null;
  const focus2 = weak[1] ?? null;
  // Unique-by-type pool so we never emit two "Reading goal" or two
  // "Flashcard warm-up" cards on the same day.
  const pool: ChallengeBlueprint[] = [
    { challenge_type: "quiz",       title: focus ? `Solve Quiz: ${focus}` : "Solve a Quiz",   description: focus ? `Attempt one quiz on ${focus} today.` : "Attempt one quiz today.", target_value: 1, xp_reward: 40 },
    { challenge_type: "flashcards", title: "Review Flashcards",                                description: "Review 10 flashcards today.",                                              target_value: 10, xp_reward: 25 },
    { challenge_type: "revision",   title: focus ? `Revise ${focus}` : "Revision round",      description: focus ? `Spend a revision session on ${focus}.` : "Complete a revision session.", target_value: 1, xp_reward: 30 },
    { challenge_type: "reading",    title: "Read Notes",                                       description: "Read notes for 10 minutes.",                                            target_value: 1, xp_reward: 20 },
    { challenge_type: "practice",   title: focus2 ? `Practice: ${focus2}` : "Practice problems", description: `Solve 5 practice problems${focus2 ? ` on ${focus2}` : ""}.`,               target_value: 5, xp_reward: 35 },
    { challenge_type: "mini_mock",  title: "Mini Mock Test",                                   description: "Attempt a 10-question mock.",                                              target_value: 1, xp_reward: 50 },
    { challenge_type: "tutor",      title: focus ? `Chat with Raman: ${focus}` : "Chat with Raman", description: focus ? `Send 3 messages to Raman about ${focus}.` : "Send 3 messages to Raman.", target_value: 3, xp_reward: 25 },
  ];
  const picked: ChallengeBlueprint[] = [];
  const usedTypes = new Set<string>();
  for (let salt = 0; picked.length < 3 && salt < 200; salt++) {
    const idx = Math.abs(hash(`${seed}:${salt}`)) % pool.length;
    const bp = pool[idx];
    if (usedTypes.has(bp.challenge_type)) continue;
    usedTypes.add(bp.challenge_type);
    picked.push(bp);
  }
  return picked;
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
  const { data } = await supabase.from("user_daily_ai_challenges").insert(rows).select();
  return data ?? [];
}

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
      .update({ progress, completed_at: completed ? new Date().toISOString() : null })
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
// Recommendations layer
// -------------------------------------------------------------------------

export type RecommendationMeta = {
  chips: string[];
  rank: number; // higher = more valuable to student
};

export type Recommendations = {
  todays_mission: DailyMission | null;
  challenges: DailyAiChallenge[];
  recommended_topic: string | null;
  recommended_quiz:
    | ({ subject?: string | null; topic?: string | null; difficulty: string; questions: number; minutes: number } & RecommendationMeta)
    | null;
  recommended_revision: ({ topic: string | null; reason: string; minutes: number } & RecommendationMeta) | null;
  recommended_flashcards: ({ topic: string | null; count: number; due: number } & RecommendationMeta) | null;
  recommended_planner_tasks: Array<{ title: string; type: string; minutes: number }>;
  mentor_advice: string;
  confidence: number;
};

/**
 * Map a challenge_type to a concrete deep-link destination. Every AI
 * Challenge card on the dashboard is a one-tap CTA — nothing display-only.
 */
export function getChallengeDestination(
  challengeType: string,
  focusTopic?: string | null,
): { to: string; search?: Record<string, string> } {
  const topic = focusTopic ?? undefined;
  switch (challengeType) {
    case "quiz":       return { to: "/ai/quiz-studio", search: topic ? { topic } : undefined };
    case "flashcards": return { to: "/ai/flashcards-studio", search: topic ? { topic } : undefined };
    case "revision":   return { to: "/notes/workspace", search: topic ? { q: topic } : undefined };
    case "reading":    return { to: "/notes/workspace" };
    case "practice":   return { to: "/ai/quiz-studio", search: { mode: "practice" } };
    case "mini_mock":  return { to: "/ai/mock-tests" };
    case "tutor":      return { to: "/ai/nova", search: topic ? { topic } : undefined };
    default:           return { to: "/dashboard" };
  }
}

export async function getRecommendations(): Promise<Recommendations> {
  const [stats, mission, challenges] = await Promise.all([
    getLearnerStats(),
    ensureTodaysMission(),
    ensureTodaysAiChallenges(),
  ]);

  const weak = (stats?.weak_topics as string[] | null) ?? [];
  const focus = weak[0] ?? stats?.recommended_next_topic ?? null;
  const momentum = Number(stats?.learning_momentum ?? 0);
  const consistency = Number(stats?.study_consistency ?? 0);
  const burnout = Number(stats?.burnout_risk ?? 0);
  const readiness = Number(stats?.exam_readiness ?? 0);
  const difficulty = momentum > 0.6 ? "hard" : momentum > 0.25 ? "medium" : "easy";
  const questions = difficulty === "hard" ? 15 : difficulty === "medium" ? 10 : 8;
  const flashcardCount = difficulty === "hard" ? 20 : difficulty === "medium" ? 12 : 8;

  const advice =
    burnout > 0.5
      ? "Take a lighter session today — short revision + one quick quiz is enough to keep your streak alive."
      : consistency < 0.3
        ? "Consistency beats intensity. Aim for one small session today, even 10 minutes counts."
        : readiness > 0.7
          ? "You're on track — sharpen your weak topics with focused practice sets."
          : focus
            ? `Spend today's session strengthening ${focus} with mixed practice.`
            : "Pick one topic, learn it deeply, and lock it in with flashcards.";

  // Impact ranking: weak-topic quizzes trump revision trumps flashcards
  // unless the learner is burnt-out (flip revision to top) or off-streak
  // (flashcards win as low-effort re-engagement).
  const quizRank =    focus ? 90 : 55;
  const reviseRank =  focus ? (burnout > 0.5 ? 95 : 70) : 45;
  const flashRank =   consistency < 0.3 ? 85 : 60;

  return {
    todays_mission: mission,
    challenges,
    recommended_topic: focus,
    recommended_quiz: {
      topic: focus,
      difficulty,
      questions,
      minutes: Math.round(questions * 0.7),
      chips: [
        difficulty.charAt(0).toUpperCase() + difficulty.slice(1),
        `${questions} questions`,
        `~${Math.round(questions * 0.7)} min`,
      ],
      rank: quizRank,
    },
    recommended_revision: focus
      ? {
          topic: focus,
          reason: "Recent low quiz scores on this topic.",
          minutes: 15,
          chips: ["Notebook", "~15 min read", "Weak topic"],
          rank: reviseRank,
        }
      : {
          topic: null,
          reason: "Warm up with a revision of yesterday's notes.",
          minutes: 10,
          chips: ["Notebook", "~10 min read"],
          rank: 40,
        },
    recommended_flashcards: {
      topic: focus,
      count: flashcardCount,
      due: flashcardCount,
      chips: [`${flashcardCount} cards`, "Due today"],
      rank: flashRank,
    },
    recommended_planner_tasks: [
      { title: focus ? `Focus session: ${focus}` : "Focus session", type: "study", minutes: difficulty === "hard" ? 45 : 25 },
      { title: "Flashcard review", type: "review", minutes: 10 },
      { title: "Reflect + summarize", type: "reflection", minutes: 5 },
    ],
    mentor_advice: advice,
    confidence: Number(stats?.recommendation_confidence ?? stats?.ai_confidence_score ?? 0),
  };
}


// -------------------------------------------------------------------------
// React hook
// -------------------------------------------------------------------------

export function useLearningEngine() {
  const [stats, setStats] = useState<LearnerStats | null>(null);
  const [mission, setMission] = useState<DailyMission | null>(null);
  const [challenges, setChallenges] = useState<DailyAiChallenge[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendations | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const s = await refreshLearnerStats();
      await ensureTodaysMission();
      const m = await syncMissionProgress();
      const c = await ensureTodaysAiChallenges();
      const r = await getRecommendations();
      setStats(s);
      setMission(m);
      setChallenges(c);
      setRecommendations(r);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    stats,
    mission,
    challenges,
    recommendations,
    loading,
    refresh,
    recordEvent: recordLearningEvent,
  };
}
