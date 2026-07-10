import { useMemo } from "react";
import { Sparkles, ListChecks, BookOpen, RotateCcw, Target, ArrowRight } from "lucide-react";
import { readReaderMemory } from "@/lib/reader-ai/reader-memory";
import type { ReadingStats } from "./use-reading-tracker";

type Kind = "mastered" | "weak" | "skipped" | "practice" | "revise" | "keep-going";

export type ReaderInsight = {
  kind: Kind;
  headline: string;
  hint: string;
  actions: { id: string; label: string; icon: React.ComponentType<{ className?: string }>; run: () => void }[];
};

type Args = {
  userId: string;
  noteTitle: string | null | undefined;
  stats: ReadingStats;
  onQuiz: () => void;
  onFlashcards: () => void;
  onRevise: () => void;
  onAskRaman: () => void;
};

/**
 * Phase D — Contextual insight derived from the existing reader memory + stats.
 * No new engine: reads `readReaderMemory` and the local `ReadingStats`.
 */
export function useReaderInsight({
  userId, noteTitle, stats, onQuiz, onFlashcards, onRevise, onAskRaman,
}: Args): ReaderInsight | null {
  return useMemo(() => {
    if (!userId) return null;
    const mem = readReaderMemory(userId);
    const struggledCount = Object.values(mem.concepts).filter((c) => c.struggled).length;
    const done = stats.maxScrollPct >= 0.9;
    const skipped = stats.maxScrollPct >= 0.6 && stats.secondsRead < 60;
    const shallow = stats.maxScrollPct < 0.4 && stats.secondsRead > 120;

    const askAction  = { id: "ask",   label: "Ask Raman",       icon: Sparkles,   run: onAskRaman };
    const quizAction = { id: "quiz",  label: "Quiz me",         icon: ListChecks, run: onQuiz };
    const fcAction   = { id: "cards", label: "Flashcards",      icon: BookOpen,   run: onFlashcards };
    const revAction  = { id: "rev",   label: "Revise weak",     icon: RotateCcw,  run: onRevise };

    const title = noteTitle ?? "this note";

    if (skipped) return {
      kind: "skipped",
      headline: "You skipped through this note.",
      hint: "A quick quiz will surface anything you missed.",
      actions: [quizAction, askAction],
    };
    if (struggledCount >= 3) return {
      kind: "weak",
      headline: "Several concepts here still look weak.",
      hint: "Revise the flagged concepts before moving on.",
      actions: [revAction, fcAction, askAction],
    };
    if (done) return {
      kind: "practice",
      headline: `Great — you finished "${title}".`,
      hint: "Lock it in with a short practice set.",
      actions: [quizAction, fcAction, askAction],
    };
    if (shallow) return {
      kind: "keep-going",
      headline: "Keep reading — you're barely in.",
      hint: "Or jump to a quick summary via Ctrl/⌘+K.",
      actions: [askAction],
    };
    return {
      kind: "mastered",
      headline: "Nice progress.",
      hint: "Ready to test yourself?",
      actions: [quizAction, fcAction],
    };
  }, [userId, noteTitle, stats.maxScrollPct, stats.secondsRead, onQuiz, onFlashcards, onRevise, onAskRaman]);
}

export function ReaderInsightCard({ insight }: { insight: ReaderInsight | null }) {
  if (!insight) return null;
  const tone: Record<Kind, string> = {
    mastered: "border-emerald-500/30 bg-emerald-500/[0.04]",
    weak:     "border-amber-500/30 bg-amber-500/[0.04]",
    skipped:  "border-orange-500/30 bg-orange-500/[0.04]",
    practice: "border-brand/30 bg-brand/[0.05]",
    revise:   "border-violet-500/30 bg-violet-500/[0.04]",
    "keep-going": "border-border bg-card/60",
  };
  return (
    <aside
      role="complementary"
      aria-label="Reading insight"
      className={`mt-16 mx-auto max-w-2xl rounded-2xl border p-5 reader-glass ${tone[insight.kind]}`}
    >
      <div className="flex items-start gap-3">
        <Target className="size-5 text-brand mt-0.5 shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-foreground">{insight.headline}</div>
          <div className="text-xs text-muted-foreground mt-1">{insight.hint}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {insight.actions.map((a) => (
              <button
                key={a.id}
                onClick={a.run}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium bg-foreground text-background hover:opacity-90"
              >
                <a.icon className="size-3.5" />
                {a.label}
                <ArrowRight className="size-3" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
