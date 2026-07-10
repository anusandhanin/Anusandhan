/**
 * knowledge-index — deterministic factories that turn concrete records
 * from the app (a chapter, a note row, a flashcard deck, a mind-map node,
 * a Raman conversation) into `LearningObjectRef`s the service can upsert.
 *
 * Keep every id here as a stable string. If the underlying table has its
 * own UUID (ai_notes.id, ai_flashcard_decks.id …) use that. Otherwise
 * derive one from the deterministic domain identifier (chapter slug,
 * mindmap node id, conversation slug). Never generate random ids.
 */

import type { LearningObjectRef } from "./relationships";

export const refs = {
  chapter(chapter: { slug: string; label: string }, subject?: string | null): LearningObjectRef {
    return {
      kind: "chapter",
      externalId: `chapter:${chapter.slug}`,
      title: chapter.label,
      subject: subject ?? null,
      chapter: chapter.label,
    };
  },
  concept(chapter: string, concept: string, subject?: string | null): LearningObjectRef {
    return {
      kind: "concept",
      externalId: `concept:${slug(chapter)}:${slug(concept)}`,
      title: concept,
      subject: subject ?? null,
      chapter,
    };
  },
  note(note: { id: string; title: string }, chapter: string, subject?: string | null): LearningObjectRef {
    return {
      kind: "note",
      externalId: `note:${note.id}`,
      title: note.title,
      subject: subject ?? null,
      chapter,
    };
  },
  deck(deck: { id: string; title: string }, chapter: string, subject?: string | null): LearningObjectRef {
    return {
      kind: "flashcard_deck",
      externalId: `deck:${deck.id}`,
      title: deck.title,
      subject: subject ?? null,
      chapter,
    };
  },
  quiz(quiz: { id: string; title: string }, chapter: string, subject?: string | null): LearningObjectRef {
    return {
      kind: "quiz",
      externalId: `quiz:${quiz.id}`,
      title: quiz.title,
      subject: subject ?? null,
      chapter,
    };
  },
  quizAttempt(attempt: { id: string; quiz_id: string }, chapter: string, subject?: string | null): LearningObjectRef {
    return {
      kind: "quiz_attempt",
      externalId: `quiz_attempt:${attempt.id}`,
      title: `Quiz attempt`,
      subject: subject ?? null,
      chapter,
      metadata: { quiz_id: attempt.quiz_id },
    };
  },
  mindmapNode(chapter: { slug: string; label: string }, nodeId: string, label: string, kind: string, subject?: string | null): LearningObjectRef {
    return {
      kind: "mindmap_node",
      externalId: `mindmap:${chapter.slug}:${nodeId}`,
      title: label,
      subject: subject ?? null,
      chapter: chapter.label,
      metadata: { nodeKind: kind, nodeId },
    };
  },
  ramanConversation(chapter: { slug: string; label: string }, subject?: string | null): LearningObjectRef {
    return {
      kind: "raman_conversation",
      externalId: `raman:${chapter.slug}`,
      title: `Raman — ${chapter.label}`,
      subject: subject ?? null,
      chapter: chapter.label,
    };
  },
  weakTopic(chapter: string, text: string, subject?: string | null): LearningObjectRef {
    return {
      kind: "weak_topic",
      externalId: `weak:${slug(chapter)}:${slug(text).slice(0, 80)}`,
      title: text,
      subject: subject ?? null,
      chapter,
    };
  },
};

function slug(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);
}
