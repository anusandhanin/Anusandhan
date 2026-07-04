import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, Layers } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/flashcards")({
  head: () => ({ meta: [{ title: "Flashcards — Anusandhan" }] }),
  component: Flashcards,
});

function Flashcards() {
  const { data: cards = [] } = useQuery({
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

  return (
    <AppShell>
      <h1 className="font-heading text-3xl font-bold mb-2">Flashcards</h1>
      <p className="text-muted-foreground mb-6">Tap a card to flip. Use arrows to navigate.</p>

      {cards.length === 0 ? (
        <div className="bg-card border border-border rounded-3xl p-12 text-center">
          <Layers className="size-10 text-muted-foreground mx-auto mb-3" />
          <h2 className="font-heading text-xl font-bold mb-1">No flashcards yet</h2>
          <p className="text-muted-foreground text-sm">Ask an admin to add flashcards to your subjects.</p>
        </div>
      ) : (
        <div className="max-w-xl mx-auto">
          <div
            onClick={() => setFlipped((f) => !f)}
            role="button"
            tabIndex={0}
            aria-label={flipped ? "Show question" : "Show answer"}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setFlipped((f) => !f); } }}
            className="aspect-[3/2] bg-card border border-border rounded-3xl p-8 grid place-items-center text-center cursor-pointer shadow-soft hover:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition duration-150 select-none motion-reduce:transition-none"
          >
            <div>
              <div className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground mb-3">{flipped ? "Answer" : "Question"}</div>
              <div className="font-heading text-2xl font-bold leading-snug">{flipped ? card.back : card.front}</div>
            </div>
          </div>
          <div className="flex items-center justify-between mt-6">
            <button aria-label="Previous card" onClick={() => { setI((x) => Math.max(0, x - 1)); setFlipped(false); }} className="size-12 grid place-items-center rounded-full bg-card border border-border hover:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition duration-150"><ChevronLeft /></button>
            <div className="text-sm text-muted-foreground tabular-nums">{i + 1} / {cards.length}</div>
            <button aria-label={flipped ? "Show question" : "Show answer"} onClick={() => setFlipped((f) => !f)} className="size-12 grid place-items-center rounded-full bg-card border border-border hover:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition duration-150"><RefreshCw className="size-4" /></button>
            <button aria-label="Next card" onClick={() => { setI((x) => Math.min(cards.length - 1, x + 1)); setFlipped(false); }} className="size-12 grid place-items-center rounded-full bg-card border border-border hover:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition duration-150"><ChevronRight /></button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
