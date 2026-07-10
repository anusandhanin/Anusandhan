/**
 * knowledge-links — high-level "wire everything up" helpers used by the
 * Workspace on mount. Composes existing TopicWorkspace data with the
 * relationship service so notes/decks/quizzes/Raman/mind-map for a chapter
 * all become linked without duplicating any source record.
 *
 * Safe to call on every workspace open — upserts are idempotent.
 */

import type { TopicWorkspace } from "@/lib/study-hub";
import { learningMemory } from "./service";
import { refs } from "./knowledge-index";
import type { LearningObject, RelatedBundle } from "./relationships";
import { EMPTY_BUNDLE } from "./relationships";

/** One-shot ingest for a chapter. Idempotent; fires-and-forgets. */
export async function ingestChapter(params: {
  chapter: { slug: string; label: string };
  subject?: string | null;
  data: TopicWorkspace | null;
}) {
  const { chapter, subject, data } = params;
  const chapterRef = refs.chapter(chapter, subject);
  // Record the chapter itself so it becomes the hub node.
  await learningMemory.recordObject(chapterRef);
  if (!data) return;

  const ramanRef = refs.ramanConversation(chapter, subject);
  await learningMemory.link(chapterRef, ramanRef, "references");

  await Promise.allSettled([
    ...data.notes.map((n) =>
      learningMemory.link(refs.note(n, chapter.label, subject), chapterRef, "appears_in")),
    ...data.decks.map((d) =>
      learningMemory.link(refs.deck(d, chapter.label, subject), chapterRef, "appears_in")),
    ...data.quizzes.map((q) =>
      learningMemory.link(refs.quiz(q, chapter.label, subject), chapterRef, "tests")),
    ...data.mistakes.map((m) =>
      learningMemory.link(
        refs.weakTopic(chapter.label, m.question_text.slice(0, 120), subject),
        chapterRef,
        "appears_in",
      )),
  ]);
}

/** Chapter-hub bundle used by the Related Knowledge panel. */
export async function getChapterBundle(chapter: { slug: string; label: string }, subject?: string | null): Promise<{
  bundle: RelatedBundle;
  hub: LearningObject | null;
}> {
  const hub = await learningMemory.findObject("chapter", `chapter:${chapter.slug}`);
  if (!hub) {
    // First-time: ensure the hub exists so subsequent panel opens have data.
    const created = await learningMemory.recordObject(refs.chapter(chapter, subject));
    return { bundle: EMPTY_BUNDLE, hub: created };
  }
  const bundle = await learningMemory.getRelatedBundle(hub.id);
  return { bundle, hub };
}
