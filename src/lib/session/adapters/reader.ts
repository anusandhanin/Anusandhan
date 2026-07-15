/**
 * Reader → LearningItem adapter.
 *
 * The Reader owns document rendering and content extraction (headings,
 * highlights, notebook TOC). This adapter turns that structure into a
 * checkpoint queue of canonical LearningItems that SessionShell can drive.
 *
 * Pure. No DOM access, no PDF parsing — callers pass whatever the Reader
 * already extracted (typically `useActiveHeading().headings`).
 */
import type { LearningItem } from "@/lib/session/learning-item";
import type { Difficulty } from "@/lib/session/types";

export type ReaderHeading = { id: string; text: string; level: number };

export interface ReaderScope {
  noteId: string;
  title: string;
  subject?: string | null;
  topic?: string | null;
}

function difficultyForLevel(level: number): Difficulty {
  if (level <= 1) return "easy";
  if (level >= 3) return "hard";
  return "medium";
}

/**
 * Build a recall checkpoint per heading. Prompt is intentionally open-ended
 * — SessionShell will render it as a reflection question and record a
 * confidence signal via the existing confidence engine.
 */
export function readerHeadingsToLearningItems(
  headings: ReadonlyArray<ReaderHeading>,
  scope: ReaderScope,
): LearningItem[] {
  const filtered = headings.filter((h) => h.level >= 1 && h.level <= 4 && h.text.trim().length > 0);
  return filtered.map((h, idx) => ({
    id: `reader:${scope.noteId}:${h.id || idx}`,
    conceptId: scope.topic ?? scope.subject ?? undefined,
    difficulty: difficultyForLevel(h.level),
    questionType: "short-answer",
    prompt: `Checkpoint · ${h.text}\n\nIn your own words, what is the key idea of this section?`,
    explanation: undefined,
    relatedConcepts: [h.text],
    tags: [scope.subject, scope.topic, h.text].filter((x): x is string => !!x),
    metadata: {
      source: "reader",
      noteId: scope.noteId,
      headingId: h.id,
      headingLevel: h.level,
      headingText: h.text,
      kind: "section-checkpoint",
    },
  }));
}

/** Convenience wrapper used at call sites. */
export function readerToLearningItems(input: {
  headings: ReadonlyArray<ReaderHeading>;
  scope: ReaderScope;
}): LearningItem[] {
  return readerHeadingsToLearningItems(input.headings, input.scope);
}
