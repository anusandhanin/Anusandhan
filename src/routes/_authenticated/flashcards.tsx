import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, Layers } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { LearningLauncher } from "@/components/learning/learning-launcher";
import { ContextualLoader, ContextualEmpty, SmartNextActions, FocusMode } from "@/components/learning";
import {
  flashcardsToLearningItems,
  type FlashcardRow,
} from "@/lib/session/adapters/flashcards";

export const Route = createFileRoute("/_authenticated/flashcards")({
  head: () => ({ meta: [{ title: "Flashcards — Anusandhan" }] }),
  component: Flashcards,
});

function Flashcards() {
  const { data: cards = [], isLoading } = useQuery({
    queryKey: ["flashcards"],
    queryFn: async () => {
      const { data, error } = await supabase.from("flashcards").select("*").limit(50);
      if (error) throw error;
      return data;
    },
  });

  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = cards[i];
  const learningItems = useMemo(
    () => flashcardsToLearningItems((cards ?? []) as FlashcardRow[]),
    [cards],
  );

  return (
    <AppShell>
      <div className="flex items-start justify-between gap-4 mb-2">
        <h1 className="font-heading text-3xl font-bold">Flashcards</h1>
        <div className="flex items-center gap-2">
          {learningItems.length > 0 ? (
            <LearningLauncher
              source="flashcards"
              profile="flashcards"
              scopeLabel="Flashcard deck"
              scopeKind="topic"
              items={learningItems}
              label="Start Learning Session"
            />
          ) : null}
          <FocusMode />
        </div>
      </div>
      <p className="text-muted-foreground mb-6">Tap a card to flip. Use arrows to navigate — or launch a guided session with Raman.</p>

      {isLoading ? (
        <div className="max-w-xl mx-auto"><ContextualLoader preset="flashcards" /></div>
      ) : cards.length === 0 ? (
        <ContextualEmpty
          icon={Layers}
          title="Your flashcard deck is empty"
          description="Generate your first deck from any note, PYQ, or concept — Raman turns them into spaced-repetition cards in seconds."
          primary={{ label: "Generate flashcards", href: "/ai/flashcards-studio" }}
        />
      ) : (
        <div className="max-w-xl mx-auto">
          <div
            onClick={() => setFlipped((f) => !f)}
            role="button"
            tabIndex={0}
            aria-label={flipped ? "Show question" : "Show answer"}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setFlipped((f) => !f); } }}
            className="relative aspect-[3/2] bg-card border border-border rounded-3xl p-8 sm:p-12 grid place-items-center text-center cursor-pointer shadow-xl hover:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition duration-200 select-none motion-reduce:transition-none"
          >
            <span aria-hidden className="absolute top-4 left-4 text-[9px] uppercase tracking-[0.18em] font-semibold px-2 py-0.5 rounded-full bg-brand-soft text-brand">
              {flipped ? "A" : "Q"}
            </span>
            <div className="w-full max-w-full break-words">
              <div className={`font-heading font-bold leading-tight tracking-tight ${
                flipped
                  ? ((card.back?.length ?? 0) > 200 ? "text-lg sm:text-xl lg:text-2xl leading-relaxed text-left" : "text-xl sm:text-2xl lg:text-3xl leading-snug")
                  : ((card.front?.length ?? 0) > 120 ? "text-2xl sm:text-3xl lg:text-4xl" : "text-3xl sm:text-4xl lg:text-5xl")
              }`}>{flipped ? card.back : card.front}</div>
            </div>
          </div>
          <div className="flex items-center justify-between mt-6">
            <button aria-label="Previous card" onClick={() => { setI((x) => Math.max(0, x - 1)); setFlipped(false); }} className="size-12 grid place-items-center rounded-full bg-card border border-border hover:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition duration-150"><ChevronLeft /></button>
            <div className="text-sm text-muted-foreground tabular-nums">{i + 1} / {cards.length}</div>
            <button aria-label={flipped ? "Show question" : "Show answer"} onClick={() => setFlipped((f) => !f)} className="size-12 grid place-items-center rounded-full bg-card border border-border hover:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition duration-150"><RefreshCw className="size-4" /></button>
            <button aria-label="Next card" onClick={() => { setI((x) => Math.min(cards.length - 1, x + 1)); setFlipped(false); }} className="size-12 grid place-items-center rounded-full bg-card border border-border hover:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition duration-150"><ChevronRight /></button>
          </div>
          <SmartNextActions className="mt-8" heading="After this deck, here's where to go next" />
        </div>
      )}
    </AppShell>
  );
}
