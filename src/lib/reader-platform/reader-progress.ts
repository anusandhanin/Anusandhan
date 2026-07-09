/**
 * Reader Progress + Analytics consumers.
 *
 * In-memory rollups. Real persistence lives behind the same public API in
 * Slice 3 — this keeps the consumer contract stable now.
 */

import type { EventRecord } from "@/lib/workflow";
import { READER_EVENTS } from "./reader-event-types";

type UserId = string;

export type ReaderProgress = {
  chapters_started: number;
  chapters_completed: number;
  chapters_abandoned: number;
  paragraphs_read: number;
  total_reading_ms: number;
};

export type ReaderAnalytics = {
  highlights: number;
  bookmarks: number;
  annotations: number;
  ai_actions: number;
  summaries: number;
  flashcards: number;
  quizzes: number;
  mindmaps: number;
  notes_created: number;
  notes_updated: number;
  tts_seconds: number;
};

const progress = new Map<UserId, ReaderProgress>();
const analytics = new Map<UserId, ReaderAnalytics>();

const emptyProgress = (): ReaderProgress => ({
  chapters_started: 0,
  chapters_completed: 0,
  chapters_abandoned: 0,
  paragraphs_read: 0,
  total_reading_ms: 0,
});

const emptyAnalytics = (): ReaderAnalytics => ({
  highlights: 0,
  bookmarks: 0,
  annotations: 0,
  ai_actions: 0,
  summaries: 0,
  flashcards: 0,
  quizzes: 0,
  mindmaps: 0,
  notes_created: 0,
  notes_updated: 0,
  tts_seconds: 0,
});

function userIdFrom(e: EventRecord): UserId | undefined {
  const uid = (e.payload as { user_id?: unknown } | undefined)?.user_id;
  return typeof uid === "string" ? uid : undefined;
}

function ensure<K, V>(map: Map<K, V>, key: K, init: () => V): V {
  const v = map.get(key);
  if (v) return v;
  const fresh = init();
  map.set(key, fresh);
  return fresh;
}

export function handleProgressEvent(e: EventRecord): void {
  const uid = userIdFrom(e);
  if (!uid) return;
  const p = ensure(progress, uid, emptyProgress);
  const dur = Number((e.payload as { duration_ms?: unknown } | undefined)?.duration_ms) || 0;
  switch (e.name) {
    case READER_EVENTS.ChapterStarted: p.chapters_started += 1; break;
    case READER_EVENTS.ChapterCompleted: p.chapters_completed += 1; p.total_reading_ms += dur; break;
    case READER_EVENTS.ChapterAbandoned: p.chapters_abandoned += 1; p.total_reading_ms += dur; break;
    case READER_EVENTS.ParagraphRead:
    case READER_EVENTS.ParagraphRevisited:
      p.paragraphs_read += 1;
      p.total_reading_ms += dur;
      break;
    default: break;
  }
}

export function handleAnalyticsEvent(e: EventRecord): void {
  const uid = userIdFrom(e);
  if (!uid) return;
  const a = ensure(analytics, uid, emptyAnalytics);
  switch (e.name) {
    case READER_EVENTS.HighlightCreated: a.highlights += 1; break;
    case READER_EVENTS.BookmarkCreated: a.bookmarks += 1; break;
    case READER_EVENTS.AnnotationCreated: a.annotations += 1; break;
    case READER_EVENTS.AiActionRequested:
    case READER_EVENTS.AiActionCompleted:
      a.ai_actions += 1;
      break;
    case READER_EVENTS.SummaryGenerated: a.summaries += 1; break;
    case READER_EVENTS.FlashcardsGenerated: a.flashcards += 1; break;
    case READER_EVENTS.QuizGenerated: a.quizzes += 1; break;
    case READER_EVENTS.MindmapGenerated: a.mindmaps += 1; break;
    case READER_EVENTS.NoteCreated: a.notes_created += 1; break;
    case READER_EVENTS.NoteUpdated: a.notes_updated += 1; break;
    case READER_EVENTS.TtsCompleted: {
      const ms = Number((e.payload as { duration_ms?: unknown } | undefined)?.duration_ms) || 0;
      a.tts_seconds += Math.round(ms / 1000);
      break;
    }
    default: break;
  }
}

export function getReaderProgress(userId: string): ReaderProgress {
  return { ...(progress.get(userId) ?? emptyProgress()) };
}

export function getReaderAnalytics(userId: string): ReaderAnalytics {
  return { ...(analytics.get(userId) ?? emptyAnalytics()) };
}

export function resetReaderRollupsForTests(): void {
  progress.clear();
  analytics.clear();
}
