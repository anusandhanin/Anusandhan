/**
 * Flashcards — full-screen review session.
 *
 * The student-first review experience: large centered card, 3D flip,
 * SM-2 confidence buttons, progress ribbon, keyboard shortcuts, and
 * contextual Raman actions once the answer is revealed.
 *
 * State is intentionally local — the parent decides when to enter/exit.
 * Rating dispatches through `useFlashcards().rate()` which persists via
 * FlashcardStore and re-queues the deck for the next tick.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, Keyboard, X } from "lucide-react";
import { toast } from "sonner";
import type { Flashcard } from "@/lib/flashcards";
import type { Confidence } from "@/lib/flashcards";
import { cardAnswer, cardTitle, cardTypeLabel } from "./content";
import { RamanCardActions } from "@/components/ai/flashcards/raman-card-actions";

const CONFIDENCE: {
  key: Confidence;
  label: string;
  hint: string;
  shortcut: string;
  ring: string;
  bg: string;
  fg: string;
}[] = [
  { key: "again", label: "Forgot", hint: "See again in a minute",  shortcut: "1", ring: "ring-rose-300",   bg: "bg-rose-100 hover:bg-rose-200",    fg: "text-rose-900" },
  { key: "hard",  label: "Hard",   hint: "Almost — sooner",         shortcut: "2", ring: "ring-amber-300",  bg: "bg-amber-100 hover:bg-amber-200",  fg: "text-amber-900" },
  { key: "good",  label: "Good",   hint: "Standard interval",       shortcut: "3", ring: "ring-emerald-300",bg: "bg-emerald-100 hover:bg-emerald-200", fg: "text-emerald-900" },
  { key: "easy",  label: "Easy",   hint: "Push further out",        shortcut: "4", ring: "ring-sky-300",    bg: "bg-sky-100 hover:bg-sky-200",      fg: "text-sky-900" },
];

export function ReviewSession(props: {
  queue: Flashcard[];
  onRate: (cardId: string, confidence: Confidence) => void;
  onExit: () => void;
}) {
  const { queue, onRate, onExit } = props;
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [rated, setRated] = useState(0);

  const card = queue[index];
  const done = !card;

  const flip = useCallback(() => setFlipped((f) => !f), []);

  const rate = useCallback(
    (confidence: Confidence) => {
      if (!card) return;
      onRate(card.id, confidence);
      setRated((n) => n + 1);
      setFlipped(false);
      // Advance visually; when queue is empty on the next tick the
      // "session complete" state renders.
      setIndex((i) => i + 1);
    },
    [card, onRate],
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement | null)?.isContentEditable) return;
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); return; }
      if (e.key === "Escape") { e.preventDefault(); onExit(); return; }
      if (flipped) {
        const hit = CONFIDENCE.find((c) => c.shortcut === e.key);
        if (hit) { e.preventDefault(); rate(hit.key); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flip, flipped, onExit, rate]);

  const progress = useMemo(() => {
    const total = rated + queue.length;
    if (!total) return 0;
    return Math.min(100, Math.round((rated / total) * 100));
  }, [queue.length, rated]);

  return (
    <div className="fixed inset-0 z-50 bg-[oklch(0.98_0.005_85)] dark:bg-canvas-bg text-canvas-ink flex flex-col">
      {/* Progress ribbon */}
      <header className="shrink-0 px-4 sm:px-8 pt-4 sm:pt-6">
        <div className="mx-auto max-w-4xl flex items-center gap-4">
          <button
            type="button"
            onClick={onExit}
            className="size-10 grid place-items-center rounded-full hover:bg-canvas-bg-alt/70 focus-visible:ring-2 focus-visible:ring-canvas-ink/20 transition"
            aria-label="Exit review"
          >
            <X className="size-4" />
          </button>
          <div className="flex-1 h-1.5 rounded-full bg-canvas-bg-alt/70 overflow-hidden">
            <div
              className="h-full bg-canvas-ink/70 transition-[width] duration-500 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="text-xs tabular-nums text-canvas-ink/60 min-w-[3rem] text-right">
            {rated} / {rated + queue.length}
          </div>
        </div>
      </header>

      {/* Card stage */}
      <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-6 sm:py-10">
        <div className="mx-auto max-w-3xl">
          {done ? (
            <SessionComplete rated={rated} onExit={onExit} />
          ) : (
            <>
              <div className="flex items-center justify-between mb-4">
                <span className="text-[10px] uppercase tracking-[0.18em] font-semibold text-canvas-ink/50">
                  {cardTypeLabel(card)}
                </span>
                {card.topic ? (
                  <span className="text-xs text-canvas-ink/60 truncate max-w-[60%]">{card.topic}</span>
                ) : null}
              </div>

              <FlipCard
                front={cardTitle(card)}
                back={cardAnswer(card)}
                flipped={flipped}
                onFlip={flip}
              />

              {!flipped ? (
                <div className="mt-8 flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={flip}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-canvas-ink text-canvas-bg font-semibold text-sm shadow-sm hover:opacity-90 focus-visible:ring-2 focus-visible:ring-canvas-ink/30 transition"
                  >
                    Show answer <ChevronRight className="size-4" />
                  </button>
                  <span className="text-[11px] text-canvas-ink/50 inline-flex items-center gap-1">
                    <Keyboard className="size-3" /> Space or Enter
                  </span>
                </div>
              ) : (
                <>
                  <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                    {CONFIDENCE.map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => rate(c.key)}
                        className={`group flex flex-col items-center gap-1 px-3 py-3 sm:py-4 rounded-2xl ${c.bg} ${c.fg} font-semibold text-sm ring-1 ${c.ring}/60 hover:ring-2 focus-visible:ring-2 transition`}
                        aria-label={`${c.label} — ${c.hint}`}
                      >
                        <span>{c.label}</span>
                        <span className="text-[10px] font-medium opacity-70">{c.hint}</span>
                        <span className="text-[10px] rounded px-1.5 py-0.5 bg-black/5 mt-0.5">{c.shortcut}</span>
                      </button>
                    ))}
                  </div>

                  <div className="mt-6">
                    <RamanCardActions
                      card={{
                        front: cardTitle(card),
                        back: cardAnswer(card),
                        subject: card.subject_id ?? card.topic ?? null,
                      }}
                    />
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function FlipCard(props: { front: string; back: string; flipped: boolean; onFlip: () => void }) {
  const { front, back, flipped, onFlip } = props;
  return (
    <button
      type="button"
      onClick={onFlip}
      aria-label={flipped ? "Show question" : "Show answer"}
      className="relative w-full aspect-[3/2] sm:aspect-[16/9] outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink/20 rounded-[32px]"
      style={{ perspective: "1400px" }}
    >
      <div
        className="relative size-full transition-transform duration-[550ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
        style={{
          transformStyle: "preserve-3d",
          transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
        }}
      >
        <CardFace side="front" text={front} />
        <CardFace side="back" text={back} />
      </div>
    </button>
  );
}

function CardFace({ side, text }: { side: "front" | "back"; text: string }) {
  const long = text.length > 220;
  return (
    <div
      className={`absolute inset-0 rounded-[32px] p-8 sm:p-12 grid place-items-center text-center bg-canvas-bg-alt/70 shadow-[0_2px_20px_-8px_rgba(0,0,0,0.08)] ${
        side === "back" ? "bg-canvas-bg-alt" : ""
      }`}
      style={{
        backfaceVisibility: "hidden",
        transform: side === "back" ? "rotateY(180deg)" : undefined,
      }}
    >
      <span className="absolute top-4 left-4 text-[10px] uppercase tracking-[0.18em] font-semibold text-canvas-ink/50">
        {side === "front" ? "Question" : "Answer"}
      </span>
      <div
        className={`font-heading font-semibold leading-tight tracking-tight text-canvas-ink whitespace-pre-wrap max-w-full break-words ${
          long ? "text-lg sm:text-xl lg:text-2xl leading-relaxed" : "text-2xl sm:text-3xl lg:text-4xl leading-snug"
        }`}
      >
        {text}
      </div>
    </div>
  );
}

function SessionComplete({ rated, onExit }: { rated: number; onExit: () => void }) {
  useEffect(() => {
    if (rated > 0) toast.success(`Nice — ${rated} card${rated === 1 ? "" : "s"} reviewed.`);
  }, [rated]);
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="text-center py-24"
      >
        <div className="size-16 rounded-full bg-emerald-100 text-emerald-800 grid place-items-center mx-auto">
          <Check className="size-7" />
        </div>
        <h2 className="mt-6 font-heading text-3xl sm:text-4xl font-semibold tracking-tight">All caught up.</h2>
        <p className="mt-3 text-canvas-ink/60 max-w-md mx-auto">
          You reviewed {rated} card{rated === 1 ? "" : "s"} in this session. Come back later for cards
          scheduled by spaced repetition.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-8 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-canvas-ink text-canvas-bg font-semibold text-sm hover:opacity-90 transition"
        >
          Back to Flashcards
        </button>
      </motion.div>
    </AnimatePresence>
  );
}
