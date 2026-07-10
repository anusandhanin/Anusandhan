/**
 * V7.9 Learning Timeline Service.
 *
 * Reads `learning_events` (RLS-scoped to auth.uid()) and shapes them into
 * chronological, human-readable timeline entries. The timeline is a pure
 * visualization over existing learning events — it never writes.
 */

import { supabase } from "@/integrations/supabase/client";

export type TimelineEventType =
  | "study_session" | "concept_learned" | "note_created" | "pdf_read"
  | "quiz_completed" | "flashcards_reviewed" | "mindmap_generated"
  | "whiteboard_edited" | "concept_mastered" | "weak_topic_identified"
  | "weak_topic_improved" | "raman_conversation" | "mock_test_completed"
  | "goal_completed" | "mission_completed" | "achievement_earned"
  | "recommendation_followed" | "other";

export type TimelineEvent = {
  id: string;
  type: TimelineEventType;
  rawType: string;
  occurredAt: string;             // ISO
  subject: string | null;
  chapter: string | null;
  conceptId: string | null;
  conceptName: string | null;
  score: number | null;
  accuracy: number | null;
  durationSeconds: number | null;
  outcome: string | null;
  source: string | null;
  metadata: Record<string, unknown>;
  /** Short human label for the card headline. */
  headline: string;
  /** One-line explanation of why the event matters. */
  summary: string;
};

const TYPE_MAP: Record<string, TimelineEventType> = {
  study_session: "study_session",
  session_start: "study_session",
  session_end: "study_session",
  concept_learned: "concept_learned",
  concept_viewed: "concept_learned",
  note_created: "note_created",
  note_saved: "note_created",
  pdf_read: "pdf_read",
  pdf_open: "pdf_read",
  quiz_completed: "quiz_completed",
  quiz_attempt: "quiz_completed",
  flashcards_reviewed: "flashcards_reviewed",
  flashcard_review: "flashcards_reviewed",
  mindmap_generated: "mindmap_generated",
  whiteboard_edited: "whiteboard_edited",
  concept_mastered: "concept_mastered",
  weak_topic_identified: "weak_topic_identified",
  weak_topic_improved: "weak_topic_improved",
  raman_conversation: "raman_conversation",
  raman_message: "raman_conversation",
  mock_test_completed: "mock_test_completed",
  goal_completed: "goal_completed",
  mission_completed: "mission_completed",
  achievement_earned: "achievement_earned",
  recommendation_followed: "recommendation_followed",
};

function normalizeType(raw: string): TimelineEventType {
  return TYPE_MAP[raw] ?? "other";
}

function buildHeadlineAndSummary(row: EventRow, type: TimelineEventType): { headline: string; summary: string } {
  const topic = row.concept_name || row.topic || row.subtopic || row.chapter || row.subject || "Study";
  switch (type) {
    case "study_session":
      return { headline: `Study session · ${topic}`,
        summary: row.duration_seconds ? `${Math.round(row.duration_seconds / 60)} min of focused study` : "Study session recorded" };
    case "quiz_completed":
      return { headline: `Quiz · ${topic}`,
        summary: row.accuracy != null ? `${Math.round(Number(row.accuracy) * 100)}% accuracy` : "Quiz completed" };
    case "flashcards_reviewed":
      return { headline: `Flashcards · ${topic}`, summary: "Deck reviewed" };
    case "concept_learned":
      return { headline: `Learned · ${topic}`, summary: "Concept added to your memory" };
    case "concept_mastered":
      return { headline: `Mastered · ${topic}`, summary: "Mastery threshold reached" };
    case "weak_topic_identified":
      return { headline: `Weak topic · ${topic}`, summary: "Flagged for review" };
    case "weak_topic_improved":
      return { headline: `Improved · ${topic}`, summary: "Weak topic recovered" };
    case "note_created":
      return { headline: `Notes · ${topic}`, summary: "Notes updated" };
    case "pdf_read":
      return { headline: `Reading · ${topic}`, summary: "PDF session" };
    case "mindmap_generated":
      return { headline: `Mind map · ${topic}`, summary: "Mind map generated" };
    case "whiteboard_edited":
      return { headline: `Whiteboard · ${topic}`, summary: "Canvas updated" };
    case "raman_conversation":
      return { headline: `Raman · ${topic}`, summary: "Mentor conversation" };
    case "mock_test_completed":
      return { headline: `Mock test · ${row.mock_name ?? topic}`,
        summary: row.score != null ? `Scored ${row.score}` : "Mock test completed" };
    case "achievement_earned":
      return { headline: `Achievement · ${topic}`, summary: "Milestone unlocked" };
    case "mission_completed":
      return { headline: `Mission complete · ${topic}`, summary: "Daily mission finished" };
    case "goal_completed":
      return { headline: `Goal reached · ${topic}`, summary: "Goal achieved" };
    case "recommendation_followed":
      return { headline: `Recommendation followed · ${topic}`, summary: "Adaptive suggestion applied" };
    default:
      return { headline: `${row.event_type} · ${topic}`, summary: "Learning event" };
  }
}

type EventRow = {
  id: string;
  event_type: string;
  source: string | null;
  subject: string | null;
  chapter: string | null;
  topic: string | null;
  subtopic: string | null;
  concept_id: string | null;
  concept_name: string | null;
  score: number | null;
  accuracy: number | null;
  duration_seconds: number | null;
  outcome: string | null;
  mock_name: string | null;
  metadata: Record<string, unknown> | null;
  occurred_at: string;
};

function toEvent(row: EventRow): TimelineEvent {
  const type = normalizeType(row.event_type);
  const { headline, summary } = buildHeadlineAndSummary(row, type);
  return {
    id: row.id,
    type,
    rawType: row.event_type,
    occurredAt: row.occurred_at,
    subject: row.subject,
    chapter: row.chapter,
    conceptId: row.concept_id,
    conceptName: row.concept_name,
    score: row.score != null ? Number(row.score) : null,
    accuracy: row.accuracy != null ? Number(row.accuracy) : null,
    durationSeconds: row.duration_seconds,
    outcome: row.outcome,
    source: row.source,
    metadata: row.metadata ?? {},
    headline,
    summary,
  };
}

export type TimelineFilters = {
  subject?: string | null;
  types?: TimelineEventType[];
  since?: string | null;  // ISO
  until?: string | null;  // ISO
  conceptId?: string | null;
  search?: string | null;
};

export async function listTimelineEvents(
  filters: TimelineFilters = {},
  limit = 200,
): Promise<TimelineEvent[]> {
  let q = supabase
    .from("learning_events")
    .select("id,event_type,source,subject,chapter,topic,subtopic,concept_id,concept_name,score,accuracy,duration_seconds,outcome,mock_name,metadata,occurred_at")
    .order("occurred_at", { ascending: false })
    .limit(limit);

  if (filters.subject) q = q.eq("subject", filters.subject);
  if (filters.conceptId) q = q.eq("concept_id", filters.conceptId);
  if (filters.since) q = q.gte("occurred_at", filters.since);
  if (filters.until) q = q.lte("occurred_at", filters.until);
  if (filters.search) q = q.or(
    `topic.ilike.%${filters.search}%,concept_name.ilike.%${filters.search}%,chapter.ilike.%${filters.search}%`,
  );

  const { data, error } = await q;
  if (error) throw error;
  const all = (data as EventRow[] | null ?? []).map(toEvent);
  if (filters.types && filters.types.length) {
    const set = new Set(filters.types);
    return all.filter(e => set.has(e.type));
  }
  return all;
}

export type TimelineStats = {
  totalEvents: number;
  studyMinutes: number;
  quizzesCompleted: number;
  conceptsMastered: number;
  streakDays: number;
  subjects: string[];
};

export function computeStats(events: TimelineEvent[]): TimelineStats {
  const days = new Set<string>();
  let studySeconds = 0, quizzes = 0, mastered = 0;
  const subjects = new Set<string>();
  for (const e of events) {
    days.add(e.occurredAt.slice(0, 10));
    if (e.durationSeconds) studySeconds += e.durationSeconds;
    if (e.type === "quiz_completed") quizzes += 1;
    if (e.type === "concept_mastered") mastered += 1;
    if (e.subject) subjects.add(e.subject);
  }
  // Streak = longest run of consecutive days ending today.
  const sortedDays = [...days].sort();
  let streak = 0;
  if (sortedDays.length) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    let cursor = today.getTime();
    const dayMs = 86_400_000;
    const set = new Set(sortedDays);
    while (set.has(new Date(cursor).toISOString().slice(0, 10))) {
      streak += 1; cursor -= dayMs;
    }
  }
  return {
    totalEvents: events.length,
    studyMinutes: Math.round(studySeconds / 60),
    quizzesCompleted: quizzes,
    conceptsMastered: mastered,
    streakDays: streak,
    subjects: [...subjects].sort(),
  };
}

/** Group events by calendar day (YYYY-MM-DD). */
export function groupByDay(events: TimelineEvent[]): { day: string; events: TimelineEvent[] }[] {
  const buckets = new Map<string, TimelineEvent[]>();
  for (const e of events) {
    const key = e.occurredAt.slice(0, 10);
    const arr = buckets.get(key) ?? [];
    arr.push(e);
    buckets.set(key, arr);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([day, events]) => ({ day, events }));
}

export const TIMELINE_TYPE_LABEL: Record<TimelineEventType, string> = {
  study_session: "Study session",
  concept_learned: "Concept learned",
  note_created: "Note",
  pdf_read: "PDF read",
  quiz_completed: "Quiz",
  flashcards_reviewed: "Flashcards",
  mindmap_generated: "Mind map",
  whiteboard_edited: "Whiteboard",
  concept_mastered: "Mastered",
  weak_topic_identified: "Weak topic",
  weak_topic_improved: "Improved",
  raman_conversation: "Raman",
  mock_test_completed: "Mock test",
  goal_completed: "Goal",
  mission_completed: "Mission",
  achievement_earned: "Achievement",
  recommendation_followed: "Recommendation",
  other: "Event",
};
