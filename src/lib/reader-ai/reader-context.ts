/**
 * Reader Context Builder.
 *
 * Consolidates everything the AI needs into a single ReaderContext value.
 * The Reader passes primitive inputs (note, selection, position) plus the
 * data it already has in memory (highlights, bookmarks, annotations from
 * `reader-data.ts` hooks); the builder assembles KG + mastery hints from
 * the existing `raman-memory` service so the Reader never queries platform
 * services directly.
 */

import { readLearningMemory } from "@/lib/raman-memory";
import type {
  ReaderContext,
  ReaderConversationTurn,
  ReaderKGContext,
  ReaderLanguage,
  ReaderMasterySnapshot,
  ReaderPositionContext,
  ReaderSelectionContext,
  ReaderStudentContext,
} from "./reader-ai-types";
import type { Highlight, Bookmark, Annotation } from "@/lib/reader-data";

export type BuildReaderContextInput = {
  user_id: string;
  note: { id: string; title: string; chapter?: string | null; topic?: string | null };
  exam?: string | null;
  subject?: string | null;
  language?: ReaderLanguage;
  device?: "desktop" | "tablet" | "mobile";
  reading_speed_wpm?: number;
  position?: Partial<ReaderPositionContext>;
  selection?: ReaderSelectionContext;
  highlights?: Highlight[];
  bookmarks?: Bookmark[];
  annotations?: Annotation[];
  history?: ReaderConversationTurn[];
  correlation_id?: string;
};

function detectDevice(): ReaderStudentContext["device"] {
  if (typeof window === "undefined") return "desktop";
  const w = window.innerWidth;
  if (w < 640) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}

function buildMastery(userId: string): ReaderMasterySnapshot {
  const mem = readLearningMemory(userId);
  const weak: string[] = [];
  const strong: string[] = [];
  const mistakes: string[] = mem.misconceptions.slice(-5);
  for (const t of Object.values(mem.topics)) {
    if (t.mastery === "new" || t.mastery === "learning" || t.struggled) weak.push(t.label);
    if (t.mastery === "confident" || t.mastery === "mastered") strong.push(t.label);
  }
  return {
    weak_topics: weak.slice(0, 8),
    strong_topics: strong.slice(0, 8),
    recent_mistakes: mistakes,
  };
}

function buildKG(
  note: BuildReaderContextInput["note"],
  highlights: Highlight[],
): ReaderKGContext {
  const concepts = new Map<string, string>();
  for (const h of highlights) if (h.concept) concepts.set(h.concept.toLowerCase(), h.concept);
  if (note.topic) concepts.set(note.topic.toLowerCase(), note.topic);
  return {
    concepts: [...concepts.values()].map((label) => ({ label })),
    prerequisites: [],
    related: [],
  };
}

function newCorrelationId(): string {
  return `reader_ai_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function buildReaderContext(input: BuildReaderContextInput): ReaderContext {
  const highlights = input.highlights ?? [];
  return {
    student: {
      user_id: input.user_id,
      exam: input.exam ?? null,
      subject: input.subject ?? null,
      language: input.language ?? "en",
      device: input.device ?? detectDevice(),
      reading_speed_wpm: input.reading_speed_wpm,
    },
    note: input.note,
    position: {
      paragraph_index: input.position?.paragraph_index ?? null,
      chapter_id: input.position?.chapter_id ?? null,
      scroll_progress: input.position?.scroll_progress,
    },
    selection: input.selection,
    highlights,
    bookmarks: input.bookmarks ?? [],
    annotations: input.annotations ?? [],
    mastery: buildMastery(input.user_id),
    knowledge_graph: buildKG(input.note, highlights),
    history: input.history ?? [],
    workflow: { correlation_id: input.correlation_id ?? newCorrelationId() },
  };
}
