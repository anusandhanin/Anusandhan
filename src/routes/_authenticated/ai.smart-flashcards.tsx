import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Brain, Sparkles, ThumbsUp, ThumbsDown, RotateCw, Zap } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { syncAfter } from "@/lib/sync-events";
import { useRestoreScroll } from "@/hooks/use-restore-scroll";
import { COPY } from "@/lib/microcopy";

import { FloatingFocusButton } from "@/lib/focus-mode";
export const Route = createFileRoute("/_authenticated/ai/smart-flashcards")({
  head: () => ({ meta: [{ title: `Smart ${COPY.terms.flashcards} — Anusandhan` }] }),
  component: SmartCards,
});


type ReviewStats = { reviewed: number; due: number; mastered: number };

function SmartCards() {
  const { user } = useAuth();
  const qc = useQueryClient();
  useRestoreScroll("ai.smart-flashcards", { target: "window" });

  const [flipped, setFlipped] = useState(false);
  const [idx, setIdx] = useState(0);

  const { data: cards = [] } = useQuery({
    queryKey: ["smart-cards"],
    queryFn: async () => {
      const { data, error } = await supabase.from("flashcards").select("*").limit(50);
      if (error) throw error;
      return data;
    },
  });

  const card = cards[idx];

  const rate = useMutation({
    mutationFn: async (rating: number) => {
      if (!card || !user) return;
      const base = 1;
      const interval = rating >= 3 ? base * (rating - 1) * 2 : 1;
      const { error } = await supabase.from("smart_flashcard_reviews").upsert(
        {
          user_id: user.id,
          flashcard_id: card.id,
          ease: 2.5 + (rating - 3) * 0.15,
          interval_days: interval,
          repetitions: rating >= 3 ? 1 : 0,
          due_at: new Date(Date.now() + interval * 86400000).toISOString(),
          last_rating: rating,
        },
        { onConflict: "user_id,flashcard_id" }
      );
      if (error) throw error;
    },
    onMutate: async (rating: number) => {
      const prevIdx = idx;
      const prevFlipped = flipped;
      setFlipped(false);
      setIdx((i) => (i + 1) % Math.max(cards.length, 1));

      const key = ["smart-cards-stats", user?.id];
      await qc.cancelQueries({ queryKey: key });
      const prevStats = qc.getQueryData<ReviewStats>(key);
      if (prevStats) {
        qc.setQueryData<ReviewStats>(key, {
          reviewed: prevStats.reviewed + 1,
          due: Math.max(0, prevStats.due - 1),
          mastered: prevStats.mastered + (rating >= 3 ? 1 : 0),
        });
      }
      return { prevIdx, prevFlipped, prevStats };
    },
    onError: (_err, _rating, ctx) => {
      if (!ctx) return;
      setIdx(ctx.prevIdx);
      setFlipped(ctx.prevFlipped);
      if (ctx.prevStats) qc.setQueryData(["smart-cards-stats", user?.id], ctx.prevStats);
      toast.error("Couldn't save your review. Please try again.");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["smart-cards-stats", user?.id] });
      syncAfter(qc, "flashcards-reviewed");
    },
  });

  const { data: stats } = useQuery({
    queryKey: ["smart-cards-stats", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("smart_flashcard_reviews")
        .select("repetitions, due_at")
        .eq("user_id", user!.id);
      if (error) throw error;
      const due = (data ?? []).filter((d) => new Date(d.due_at) <= new Date()).length;
      const mastered = (data ?? []).filter((d) => d.repetitions >= 3).length;
      return { reviewed: data?.length ?? 0, due, mastered };
    },
  });

  return (
    <AppShell>
      <PageCanvas>
      <FloatingFocusButton module="flashcards" />
      <header className="mb-6 flex items-center gap-3">
        <div className="size-12 rounded-2xl bg-brand-soft text-brand grid place-items-center">
          <Brain className="size-6" />
        </div>
        <div>
          <h1 className="font-heading text-3xl font-bold">Smart Flashcards</h1>
          <p className="text-muted-foreground text-sm">Spaced repetition powered by AI difficulty tuning.</p>
        </div>
      </header>

      <div className="grid sm:grid-cols-3 gap-4 mb-6">
        <Stat label="Due today" value={stats?.due ?? 0} icon={Zap} tone="warning" />
        <Stat label="Reviewed" value={stats?.reviewed ?? 0} icon={RotateCw} tone="brand" />
        <Stat label="Mastered" value={stats?.mastered ?? 0} icon={Sparkles} tone="success" />
      </div>

      <div className="bg-card border border-border rounded-3xl p-6">
        {card ? (
          <>
            <div className="text-xs text-muted-foreground text-center mb-3">Card {idx + 1} of {cards.length}</div>
            <button
              onClick={() => setFlipped((f) => !f)}
              className="w-full min-h-[260px] bg-card text-foreground border border-border/60 rounded-3xl p-8 grid place-items-center text-center shadow-lg hover:scale-[1.01] transition"
            >
              <div>
                <div className="text-[10px] uppercase tracking-widest opacity-70 mb-3">{flipped ? "Answer" : "Question"}</div>
                <div className="text-2xl font-heading font-bold leading-relaxed">
                  {flipped ? card.back : card.front}
                </div>
                {!flipped && <div className="mt-6 text-xs opacity-70">Tap to reveal</div>}
              </div>
            </button>

            {flipped && (
              <div className="mt-6">
                <div className="text-xs text-center text-muted-foreground mb-3">How well did you know it?</div>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { r: 1, label: "Again", cls: "bg-destructive/15 text-destructive hover:bg-destructive/25" },
                    { r: 2, label: "Hard", cls: "bg-warning/15 text-warning hover:bg-warning/25" },
                    { r: 3, label: "Good", cls: "bg-brand-soft text-brand hover:bg-brand/15" },
                    { r: 4, label: "Easy", cls: "bg-success/15 text-success hover:bg-success/25" },
                  ].map((b) => (
                    <button
                      key={b.r}
                      onClick={() => rate.mutate(b.r)}
                      className={`py-3 rounded-xl font-bold text-sm transition ${b.cls}`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-16">
            <Brain className="size-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No flashcards yet. Add some from the Flashcards section.</p>
          </div>
        )}
      </div>

      <div className="mt-6 p-4 bg-brand-soft border border-brand/20 rounded-2xl flex items-center gap-3">
        <Sparkles className="size-5 text-brand shrink-0" />
        <p className="text-sm text-brand-foreground/80 text-foreground">
          <strong>Coming soon:</strong> AI will auto-generate flashcards from your notes and tune review intervals based on memory science.
        </p>
      </div>
          </PageCanvas>
    </AppShell>
  );
}

function Stat({ label, value, icon: Icon, tone }: { label: string; value: number; icon: any; tone: "brand" | "warning" | "success" }) {
  const tones = {
    brand: "bg-brand-soft text-brand",
    warning: "bg-warning/15 text-warning",
    success: "bg-success/15 text-success",
  } as const;
  return (
    <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
      <div className={`size-10 rounded-xl grid place-items-center ${tones[tone]}`}><Icon className="size-4" /></div>
      <div>
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</div>
        <div className="font-heading text-xl font-bold">{value}</div>
      </div>
    </div>
  );
}
