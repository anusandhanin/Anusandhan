// Client-side one-click helpers that turn a completed quiz into reusable
// learning assets (flashcards, revision pack). Reuses the existing AI
// generators — no prompt or backend changes.

import { supabase } from "@/integrations/supabase/client";
import { generateFlashcards, generateRevisionPack, generateMindMap, generateNotes } from "@/lib/ai.functions";
import { toast } from "sonner";
import type { QuizQuestion, UserAnswer } from "@/lib/quiz-types";
import { gradeAll, weakConcepts } from "@/lib/quiz-grade";

export type QuizContextForAssets = {
  userId: string;
  quizTitle: string;
  questions: QuizQuestion[];
  answers: Record<string, UserAnswer>;
  settings: any;
};

function buildContextText(ctx: QuizContextForAssets) {
  const graded = gradeAll(ctx.questions, ctx.answers, ctx.settings);
  const wrong = ctx.questions.filter((_, i) => !graded.graded[i].correct);
  const weak = weakConcepts(ctx.questions, graded.graded);
  const bullets = wrong.slice(0, 15).map((q, i) => {
    const answer = Array.isArray(q.answer) ? (q.answer as string[]).join(" / ") : String(q.answer ?? "");
    return `${i + 1}. Q: ${q.prompt}\n   Correct: ${answer}\n   Explanation: ${q.explanation || "(none)"}`;
  }).join("\n");
  return { weak, wrong, bulletText: bullets, graded };
}

/**
 * Analyze wrong answers + weak concepts and generate a fresh flashcard deck.
 * Persists into ai_flashcard_decks / ai_flashcards. Returns the new deck id.
 */
export async function generateFlashcardsFromQuiz(ctx: QuizContextForAssets): Promise<{ deckId: string; count: number }> {
  const { weak, wrong, bulletText } = buildContextText(ctx);
  const topic = ctx.quizTitle;
  const count = Math.max(5, Math.min(20, wrong.length || 10));

  const prompt =
    `Create ${count} exam-quality flashcards to help me master the topics I got wrong.\n\n` +
    `Weak concepts: ${weak.join(", ") || "general"}\n\n` +
    `Focus on these missed questions:\n${bulletText || "(no wrong answers — pick the trickiest ideas from this topic)"}`;

  const res: any = await generateFlashcards({ data: { topic, prompt, count } });
  const aiCards = Array.isArray(res?.cards) ? res.cards : [];
  if (!aiCards.length) throw new Error("Raman couldn't build flashcards for this quiz.");

  const { data: deck, error } = await supabase.from("ai_flashcard_decks").insert({
    user_id: ctx.userId,
    title: `${topic} — Wrong-answer cards`,
    description: `Auto-generated from quiz: ${topic}`,
    source_type: "quiz",
    subject: null,
    source_meta: { count: aiCards.length, weak, quiz_title: topic },
  }).select().single();
  if (error || !deck) throw error || new Error("Failed to create deck");

  const rows = aiCards.map((c: any, i: number) => ({
    user_id: ctx.userId,
    deck_id: deck.id,
    card_type: c.card_type ?? "qa",
    front: String(c.front ?? ""),
    back: String(c.back ?? ""),
    hint: c.hint ?? null,
    formula: c.formula ?? null,
    sort_order: i,
    source_type: "quiz",
    source_id: null,
    source_ref: { quiz_title: topic },
  }));
  const { error: e2 } = await supabase.from("ai_flashcards").insert(rows);
  if (e2) throw e2;
  return { deckId: deck.id, count: aiCards.length };
}

/**
 * Generate a complete AI Revision Pack for this quiz and persist it as an
 * ai_notes row with format='revision_pack'. Returns the note id.
 */
export async function generateRevisionPackFromQuiz(ctx: QuizContextForAssets): Promise<{ noteId: string; title: string }> {
  const { weak, bulletText } = buildContextText(ctx);
  const topic = ctx.quizTitle;
  const contextText =
    `Build a premium Revision Pack for a student who just finished this quiz.\n\n` +
    `Quiz: ${topic}\n` +
    `Weak concepts: ${weak.join(", ") || "general topic mastery"}\n\n` +
    `Missed questions with explanations:\n${bulletText || "(no wrong answers)"}\n\n` +
    `Include these sections as Markdown headings:\n` +
    `# ${topic} — Revision Pack\n## Summary\n## Key Concepts\n## Important Facts\n## Comparison Tables\n## Memory Tricks\n## Frequently Confused Topics\n## Exam Tips\n## Previous-Year Style Insights`;

  const res: any = await generateRevisionPack({ data: { context: contextText } });
  const md = String(res?.content ?? res?.text ?? "").trim();
  if (!md) throw new Error("Raman couldn't build a revision pack. Try again in a moment.");

  const title = `${topic} — Revision Pack`;
  const { data: note, error } = await supabase.from("ai_notes").insert({
    user_id: ctx.userId,
    title,
    content: md,
    format: "revision_pack",
    subject: null,
    topic,
    tags: ["revision-pack", "quiz"],
    metadata: { quiz_title: topic, weak_concepts: weak } as any,
  }).select("id").single();
  if (error || !note) throw error || new Error("Failed to save revision pack");
  return { noteId: note.id, title };
}
