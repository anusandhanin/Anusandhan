// Client-side one-click helpers that turn a completed quiz into reusable
// learning assets (flashcards, revision pack). Reuses the existing AI
// generators — no prompt or backend changes.

import { supabase } from "@/integrations/supabase/client";
import { generateFlashcards, generateRevisionPack, generateMindMap, generateNotes } from "@/lib/ai.functions";
import { toast } from "sonner";
import type { QuizQuestion, UserAnswer } from "@/lib/quiz-types";
import { gradeAll, weakConcepts } from "@/lib/quiz-grade";
import { retryWithTimeout, toFriendlyMessage } from "@/lib/retry";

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

  const res: any = await retryWithTimeout(() => generateFlashcards({ data: { topic, prompt, count } }));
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

  const res: any = await retryWithTimeout(() => generateRevisionPack({ data: { context: contextText } }));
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

/* --------------------------------------------------------------------------
 * Mind Map — save as an ai_notes row with format='mindmap' so it is
 * durable, downloadable, and viewable across sessions.
 * ------------------------------------------------------------------------ */
export async function generateMindMapFromQuiz(ctx: QuizContextForAssets): Promise<{ noteId: string }> {
  const { weak, bulletText } = buildContextText(ctx);
  const topic = ctx.quizTitle;
  const res: any = await retryWithTimeout(() => generateMindMap({
    data: {
      topic,
      prompt:
        `Build a hierarchical mind map (Markdown outline with headings and nested bullets) ` +
        `centered on "${topic}". Emphasise these weak areas: ${weak.join(", ") || "core ideas"}. ` +
        `Anchor branches on the concepts behind these missed questions:\n${bulletText || "(none)"}`,
    },
  }));
  const md = String(res?.content ?? res?.text ?? res?.markdown ?? "").trim();
  if (!md) throw new Error("Mind map generation returned empty output");
  const { data: note, error } = await supabase.from("ai_notes").insert({
    user_id: ctx.userId, title: `${topic} — Mind Map`, content: md,
    format: "mindmap", topic, tags: ["mindmap", "quiz"],
    metadata: { quiz_title: topic, weak_concepts: weak } as any,
  }).select("id").single();
  if (error || !note) throw error || new Error("Failed to save mind map");
  return { noteId: note.id };
}

/* --------------------------------------------------------------------------
 * AI Notes — condensed explanatory notes for the weak areas.
 * ------------------------------------------------------------------------ */
export async function generateNotesFromQuiz(ctx: QuizContextForAssets): Promise<{ noteId: string }> {
  const { weak, bulletText } = buildContextText(ctx);
  const topic = ctx.quizTitle;
  const res: any = await generateNotes({
    data: {
      topic,
      prompt:
        `Write concise, exam-focused study notes for "${topic}" tailored to a student who just ` +
        `missed the following. Weak concepts: ${weak.join(", ") || "general"}. ` +
        `Missed questions:\n${bulletText || "(none)"}\n` +
        `Include: Overview, Core Concepts, Worked Examples, Common Pitfalls, Quick Recap.`,
    },
  });
  const md = String(res?.content ?? res?.text ?? "").trim();
  if (!md) throw new Error("Notes generation returned empty output");
  const { data: note, error } = await supabase.from("ai_notes").insert({
    user_id: ctx.userId, title: `${topic} — Study Notes`, content: md,
    format: "notes", topic, tags: ["notes", "quiz"],
    metadata: { quiz_title: topic, weak_concepts: weak } as any,
  }).select("id").single();
  if (error || !note) throw error || new Error("Failed to save notes");
  return { noteId: note.id };
}

/* --------------------------------------------------------------------------
 * Auto-enrichment preferences (localStorage per user).
 * Mistake Book / concept mastery / analytics are always on — those are
 * DB-side triggers on submit_quiz_attempt, no client work needed.
 * ------------------------------------------------------------------------ */
export type AutoEnrichPrefs = {
  flashcards: boolean;
  revisionPack: boolean;
  mindMap: boolean;
  notes: boolean;
};
const PREFS_KEY = "anusandhan.auto_enrich.v1";
export const DEFAULT_AUTO_ENRICH: AutoEnrichPrefs = {
  flashcards: true, revisionPack: true, mindMap: false, notes: false,
};
export function loadAutoEnrichPrefs(): AutoEnrichPrefs {
  if (typeof window === "undefined") return DEFAULT_AUTO_ENRICH;
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_AUTO_ENRICH;
    return { ...DEFAULT_AUTO_ENRICH, ...(JSON.parse(raw) as Partial<AutoEnrichPrefs>) };
  } catch { return DEFAULT_AUTO_ENRICH; }
}
export function saveAutoEnrichPrefs(p: AutoEnrichPrefs) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* ignore */ }
}

/* --------------------------------------------------------------------------
 * Orchestrator — runs enabled enrichers independently in the background.
 * Each task is isolated: one failure never blocks the others.
 * ------------------------------------------------------------------------ */
export type AutoEnrichmentOptions = {
  attemptId: string;
  prefs?: AutoEnrichPrefs;
  status?: string | null; // skip if 'abandoned'
  queryClient?: import("@tanstack/react-query").QueryClient;
};

const ATTEMPT_MARK_PREFIX = "anusandhan.enriched.";

export function isAttemptEnriched(attemptId: string) {
  if (typeof window === "undefined") return false;
  try { return !!localStorage.getItem(ATTEMPT_MARK_PREFIX + attemptId); } catch { return false; }
}
function markAttemptEnriched(attemptId: string) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(ATTEMPT_MARK_PREFIX + attemptId, String(Date.now())); } catch { /* ignore */ }
}

export async function runAutoQuizEnrichment(
  ctx: QuizContextForAssets,
  opts: AutoEnrichmentOptions,
): Promise<void> {
  if (opts.status === "abandoned") return;
  if (isAttemptEnriched(opts.attemptId)) return;

  const prefs = opts.prefs ?? loadAutoEnrichPrefs();
  const graded = gradeAll(ctx.questions, ctx.answers, ctx.settings);
  const wrongCount = graded.graded.filter((g) => !g.correct).length;

  // Smart-condition guard: only spend AI credits on a quiz worth learning from.
  if (ctx.questions.length < 5) return;
  if (wrongCount === 0) { markAttemptEnriched(opts.attemptId); return; }

  markAttemptEnriched(opts.attemptId); // set early so re-mounts don't double-run

  const tasks: Array<{ label: string; event: import("./sync-events").SyncEvent; run: () => Promise<void> }> = [];
  if (prefs.flashcards) tasks.push({
    label: "🧠 Flashcards ready",
    event: "flashcards-created",
    run: async () => { await generateFlashcardsFromQuiz(ctx); },
  });
  if (prefs.revisionPack) tasks.push({
    label: "📘 Revision Pack ready",
    event: "revision-pack-created",
    run: async () => { await generateRevisionPackFromQuiz(ctx); },
  });
  if (prefs.mindMap) tasks.push({
    label: "🗺️ Mind Map ready",
    event: "mindmap-created",
    run: async () => { await generateMindMapFromQuiz(ctx); },
  });
  if (prefs.notes) tasks.push({
    label: "📝 Study Notes ready",
    event: "notes-changed",
    run: async () => { await generateNotesFromQuiz(ctx); },
  });

  const { syncAfter } = await import("./sync-events");

  await Promise.allSettled(
    tasks.map(async (t) => {
      try {
        await t.run();
        toast.success(t.label, { duration: 3500 });
        // Per-task sync so the Study Hub / Timeline update as each asset lands.
        if (opts.queryClient) syncAfter(opts.queryClient, t.event);
      } catch (e: any) {
        // Silent per-task failure — never block the pipeline. Show friendly hint.
        console.warn("[auto-enrich]", t.label, e?.message || e);
        toast.error(`${t.label.replace(" ready", "")} skipped`, {
          description: toFriendlyMessage(e, "Raman will retry this later."),
          duration: 4000,
        });
      }
    }),
  );

  // Refresh Raman's Intelligence Engine so next-best-action reflects this attempt.
  try {
    const { supabase } = await import("@/integrations/supabase/client");
    await supabase.rpc("compute_raman_priority_scores" as never);
  } catch (e: any) {
    console.warn("[auto-enrich] priority recompute skipped:", e?.message || e);
  }

  // Final broad sync for quiz completion: dashboard, mistake book, mastery,
  // timeline, raman context, next-best-action. Batched so the many prefixes
  // above collapse with this into a single refetch wave.
  if (opts.queryClient) syncAfter(opts.queryClient, "quiz-completed");
}
