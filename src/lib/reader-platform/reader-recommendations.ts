/**
 * Reader Recommendation Consumer.
 *
 * Reacts to reading behaviour and emits lightweight recommendation
 * suggestions. Storage is in-memory; a persistent writer can be wired in
 * Slice 3 without changing this surface.
 */

import type { EventRecord } from "@/lib/workflow";
import { READER_EVENTS } from "./reader-event-types";

export type ReaderRecommendation = {
  id: string;
  user_id: string;
  kind: "revise" | "quiz" | "flashcards" | "continue" | "focus_concept";
  reason: string;
  note_id?: string | null;
  concept_id?: string | null;
  created_at: string;
};

const recs = new Map<string, ReaderRecommendation[]>();

function push(userId: string, rec: Omit<ReaderRecommendation, "id" | "user_id" | "created_at">) {
  const list = recs.get(userId) ?? [];
  list.push({
    id: `rec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    user_id: userId,
    created_at: new Date().toISOString(),
    ...rec,
  });
  // Keep only the most recent 100 per user so memory stays bounded.
  if (list.length > 100) list.splice(0, list.length - 100);
  recs.set(userId, list);
}

export function handleRecommendationEvent(e: EventRecord): void {
  const payload = (e.payload ?? {}) as Record<string, unknown>;
  const uid = typeof payload.user_id === "string" ? payload.user_id : undefined;
  if (!uid) return;
  const note_id = (payload.note_id as string | undefined) ?? null;
  const concept_id = (payload.concept_id as string | undefined) ?? null;

  switch (e.name) {
    case READER_EVENTS.ChapterCompleted:
      push(uid, { kind: "quiz", note_id, reason: "chapter_completed" });
      push(uid, { kind: "flashcards", note_id, reason: "chapter_completed" });
      break;
    case READER_EVENTS.ChapterAbandoned:
      push(uid, { kind: "continue", note_id, reason: "chapter_abandoned" });
      break;
    case READER_EVENTS.ParagraphRevisited:
      push(uid, { kind: "revise", note_id, reason: "paragraph_revisited" });
      break;
    case READER_EVENTS.HighlightCreated:
      if (concept_id) push(uid, { kind: "focus_concept", note_id, concept_id, reason: "highlight_created" });
      break;
    default: break;
  }
}

export function getReaderRecommendations(userId: string): ReaderRecommendation[] {
  return (recs.get(userId) ?? []).slice().reverse();
}

export function resetReaderRecommendationsForTests(): void {
  recs.clear();
}
