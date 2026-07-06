// Turn a set of Mistake Book rows into permanent learning assets
// (flashcards deck, study notes). Reuses existing AI generators.

import { supabase } from "@/integrations/supabase/client";
import { generateFlashcards, generateNotes } from "@/lib/ai.functions";
import type { Mistake } from "@/lib/intelligence.functions";

function summarize(mistakes: Mistake[]) {
  const subjects = Array.from(new Set(mistakes.map((m) => m.subject).filter(Boolean))) as string[];
  const bullets = mistakes.slice(0, 25).map((m, i) =>
    `${i + 1}. Q: ${m.question_text}\n   Correct: ${m.correct_answer ?? "—"}\n   You wrote: ${m.user_answer ?? "—"}${m.explanation ? `\n   Note: ${m.explanation}` : ""}`,
  ).join("\n");
  const title = subjects.length === 1 ? `${subjects[0]} — Mistake review`
    : subjects.length > 1 ? `Cross-subject mistake review` : `Mistake review`;
  return { subjects, bullets, title };
}

export async function generateFlashcardsFromMistakes(
  userId: string, mistakes: Mistake[],
): Promise<{ deckId: string; count: number }> {
  const { subjects, bullets, title } = summarize(mistakes);
  const count = Math.max(5, Math.min(20, mistakes.length));
  const res: any = await generateFlashcards({
    data: {
      topic: title,
      count,
      prompt:
        `Turn these missed questions into ${count} exam-quality flashcards focused on the ` +
        `underlying concept, not just the trivia. Emphasise the distinction between the ` +
        `student's wrong answer and the correct one.\n\n${bullets}`,
    },
  });
  const cards = Array.isArray(res?.cards) ? res.cards : [];
  if (!cards.length) throw new Error("Raman couldn't build flashcards from these mistakes.");

  const { data: deck, error } = await supabase.from("ai_flashcard_decks").insert({
    user_id: userId, title, description: `Generated from ${mistakes.length} mistakes`,
    source_type: "mistakes", subject: subjects[0] ?? null,
    source_meta: { count: cards.length, mistake_ids: mistakes.map((m) => m.id) },
  }).select().single();
  if (error || !deck) throw error || new Error("Failed to create deck");

  const rows = cards.map((c: any, i: number) => ({
    user_id: userId, deck_id: deck.id, card_type: c.card_type ?? "qa",
    front: String(c.front ?? ""), back: String(c.back ?? ""),
    hint: c.hint ?? null, formula: c.formula ?? null, sort_order: i,
    source_type: "mistakes", source_ref: { mistake_ids: mistakes.map((m) => m.id) },
  }));
  const { error: e2 } = await supabase.from("ai_flashcards").insert(rows);
  if (e2) throw e2;
  return { deckId: deck.id, count: cards.length };
}

export async function generateNotesFromMistakes(
  userId: string, mistakes: Mistake[],
): Promise<{ noteId: string; title: string }> {
  const { subjects, bullets, title } = summarize(mistakes);
  const res: any = await generateNotes({
    data: {
      topic: title,
      prompt:
        `Write focused study notes that fix the mistakes below. For each cluster of ` +
        `related mistakes: explain the concept, contrast the wrong answer with the ` +
        `correct one, and give a memory trick or worked example.\n\n${bullets}`,
    },
  });
  const md = String(res?.content ?? res?.text ?? "").trim();
  if (!md) throw new Error("Raman couldn't build notes for these mistakes.");
  const { data: note, error } = await supabase.from("ai_notes").insert({
    user_id: userId, title, content: md, format: "notes",
    subject: subjects[0] ?? null, topic: title,
    tags: ["notes", "mistakes"],
    metadata: { mistake_ids: mistakes.map((m) => m.id) } as any,
  }).select("id").single();
  if (error || !note) throw error || new Error("Failed to save notes");
  return { noteId: note.id, title };
}

/* --------------------------- mastery-stage badge --------------------------- */
export type MasteryStage = "learning" | "improving" | "nearly-mastered" | "mastered";
export function masteryStage(m: Pick<Mistake, "mastery" | "resolved_at">): MasteryStage {
  const v = Number(m.mastery ?? 0);
  if (m.resolved_at || v >= 0.9) return "mastered";
  if (v >= 0.6) return "nearly-mastered";
  if (v >= 0.3) return "improving";
  return "learning";
}
export function stageLabel(s: MasteryStage) {
  return s === "mastered" ? "Mastered"
    : s === "nearly-mastered" ? "Nearly Mastered"
    : s === "improving" ? "Improving" : "Learning";
}
export function stageTone(s: MasteryStage) {
  return s === "mastered" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
    : s === "nearly-mastered" ? "bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30"
    : s === "improving" ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30"
    : "bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30";
}
