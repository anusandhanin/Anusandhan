/**
 * Reader Platform — canonical event name catalog & typed envelope.
 *
 * The Reader only ever produces these strings. Consumers (Knowledge Graph,
 * Analytics, Progress, Recommendations, Missions, Observability) subscribe
 * off them without any reverse dependency on the Reader.
 */

export const READER_EVENT_CATEGORY = "reader" as const;

export const READER_EVENTS = {
  ChapterStarted: "reader.chapter.started",
  ChapterCompleted: "reader.chapter.completed",
  ChapterAbandoned: "reader.chapter.abandoned",
  ParagraphRead: "reader.paragraph.read",
  ParagraphRevisited: "reader.paragraph.revisited",
  HighlightCreated: "reader.highlight.created",
  HighlightUpdated: "reader.highlight.updated",
  HighlightDeleted: "reader.highlight.deleted",
  BookmarkCreated: "reader.bookmark.created",
  BookmarkDeleted: "reader.bookmark.deleted",
  AnnotationCreated: "reader.annotation.created",
  AnnotationUpdated: "reader.annotation.updated",
  AnnotationDeleted: "reader.annotation.deleted",
  AiActionRequested: "reader.ai.action.requested",
  AiActionCompleted: "reader.ai.action.completed",
  SummaryGenerated: "reader.summary.generated",
  FlashcardsGenerated: "reader.flashcards.generated",
  QuizGenerated: "reader.quiz.generated",
  MindmapGenerated: "reader.mindmap.generated",
  NoteCreated: "reader.note.created",
  NoteUpdated: "reader.note.updated",
  TtsStarted: "reader.tts.started",
  TtsCompleted: "reader.tts.completed",
} as const;

export type ReaderEventName = (typeof READER_EVENTS)[keyof typeof READER_EVENTS];

export type ReaderEventPayload = {
  note_id?: string | null;
  chapter_id?: string | null;
  paragraph_id?: string | null;
  paragraph_index?: number | null;
  concept_id?: string | null;
  duration_ms?: number;
  device?: "desktop" | "tablet" | "mobile";
  platform?: "web" | "ios" | "android";
  [k: string]: unknown;
};

export type ReaderEventEnvelope = {
  event_id: string;
  workflow_id?: string;
  correlation_id: string;
  user_id: string;
  name: ReaderEventName;
  timestamp: string;
  payload: ReaderEventPayload;
  metadata: Record<string, unknown>;
};
