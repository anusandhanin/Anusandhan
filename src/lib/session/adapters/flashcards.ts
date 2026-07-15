/**
 * Flashcards → LearningItem adapter.
 *
 * Maps flashcards (either the DB row shape `{ id, front, back, ... }` used
 * by the /flashcards route, or the canonical `Flashcard` from
 * `@/lib/flashcards`) into the shared LearningItem contract consumed by
 * SessionShell / LearningLauncher.
 *
 * Pure. No business logic, no review scheduling, no persistence.
 */
import type { LearningItem } from "@/lib/session/learning-item";
import type { Difficulty } from "@/lib/session/types";
import type { Flashcard, CardContent } from "@/lib/flashcards/flashcard-store";

/** Loose row shape used by the current /flashcards Supabase query. */
export type FlashcardRow = {
  id: string;
  front?: string | null;
  back?: string | null;
  hint?: string | null;
  explanation?: string | null;
  concept_id?: string | null;
  chapter_id?: string | null;
  topic?: string | null;
  tags?: string[] | null;
  difficulty?: string | null;
};

function toDifficulty(d?: string | null): Difficulty {
  if (d === "easy") return "easy";
  if (d === "hard" || d === "expert") return "hard";
  return "medium";
}

function summarize(content: CardContent): { prompt: string; answer?: string; explanation?: string; choices?: string[] } {
  switch (content.type) {
    case "basic":
      return { prompt: content.question, answer: content.answer, explanation: content.explanation };
    case "definition":
      return { prompt: content.term, answer: content.definition, explanation: content.example };
    case "formula":
      return { prompt: content.name, answer: content.latex, explanation: content.use_case };
    case "image":
      return { prompt: content.prompt, answer: content.answer };
    case "diagram":
      return { prompt: content.prompt, answer: content.labels.join(", ") };
    case "code":
      return { prompt: content.prompt, answer: content.code, explanation: content.expected_output };
    case "mcq":
      return {
        prompt: content.question,
        answer: content.options.find((o) => o.correct)?.text,
        choices: content.options.map((o) => o.text),
        explanation: content.explanation,
      };
    case "true-false":
      return { prompt: content.statement, answer: content.correct ? "True" : "False", choices: ["True", "False"], explanation: content.explanation };
    case "cloze":
      return { prompt: content.text, answer: content.blanks.join(" · ") };
    case "fill-blanks":
      return { prompt: content.prompt, answer: content.answers.join(" · ") };
    case "timeline":
      return { prompt: content.prompt, answer: content.events.map((e) => `${e.when}: ${e.label}`).join("\n") };
    case "comparison":
      return { prompt: content.prompt, answer: `${content.left} vs ${content.right}\n${content.differences.join("\n")}` };
  }
}

export function flashcardRowToLearningItem(row: FlashcardRow): LearningItem {
  const prompt = (row.front ?? "").toString().trim() || "(untitled card)";
  const answer = (row.back ?? "").toString();
  return {
    id: row.id,
    conceptId: row.concept_id ?? row.topic ?? undefined,
    difficulty: toDifficulty(row.difficulty),
    questionType: "flashcard",
    prompt,
    correctAnswer: answer || undefined,
    explanation: row.explanation ?? undefined,
    relatedConcepts: row.tags ?? undefined,
    tags: row.tags ?? undefined,
    metadata: {
      source: "flashcards",
      hint: row.hint ?? undefined,
      chapterId: row.chapter_id ?? undefined,
      topic: row.topic ?? undefined,
    },
  };
}

export function flashcardToLearningItem(card: Flashcard): LearningItem {
  const s = summarize(card.content);
  return {
    id: card.id,
    conceptId: card.concept_ids?.[0] ?? card.topic,
    difficulty: card.review.mastered ? "easy" : card.review.lapses > 1 ? "hard" : "medium",
    questionType: card.content.type === "mcq" ? "mcq" : card.content.type === "true-false" ? "true-false" : "flashcard",
    prompt: s.prompt,
    choices: s.choices,
    correctAnswer: s.answer,
    explanation: s.explanation,
    relatedConcepts: card.concept_ids,
    tags: card.tags,
    metadata: {
      source: "flashcards",
      cardType: card.content.type,
      chapterId: card.chapter_id,
      topic: card.topic,
      review: card.review,
    },
  };
}

export function flashcardsToLearningItems(input: ReadonlyArray<FlashcardRow | Flashcard>): LearningItem[] {
  return input.map((c) =>
    "content" in c && c.content && typeof (c as Flashcard).content === "object"
      ? flashcardToLearningItem(c as Flashcard)
      : flashcardRowToLearningItem(c as FlashcardRow),
  );
}
