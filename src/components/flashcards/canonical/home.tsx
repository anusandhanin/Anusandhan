/**
 * Flashcards — Experience V2.
 *
 * Split-screen tactile review: pastel card on the left, calm copy and
 * primary CTA on the right, four rating pills below, floating shuffle
 * top-right, contextual Raman actions inline on the answer face.
 *
 * Motion is owned by framer-motion. Nothing appears instantly.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type PanInfo,
  type Variants,
} from "framer-motion";
import {
  BookOpen,
  Brain,
  Link2,
  Plus,
  Shuffle,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { ramanCardAction, type RamanCardAction } from "@/lib/ai.functions";
import type { Flashcard, Confidence } from "@/lib/flashcards";
import { cardAnswer, cardTitle } from "./content";
import { useFlashcards } from "./hooks";
import { GenerateSheet } from "./generate-sheet";

/* ────────────────────────────────────────────────────────────────
 * Palette — locked to the reference. All tokens are inline so the
 * experience is self-contained and doesn't drift with theme changes.
 * ──────────────────────────────────────────────────────────────── */

const COLOR = {
  bg: "#F7F4EE",         // warm off-white
  card: "#BFEFF2",       // pastel cyan
  cardShadow: "0 40px 80px -30px rgba(15, 30, 60, 0.28), 0 12px 30px -12px rgba(15,30,60,0.14)",
  ink: "#0B1220",        // almost-black
  inkMuted: "#5B667A",   // muted gray
  navy: "#0F172A",       // deep navy
  pill: "#EEE9DF",       // soft segmented rest
  pillActive: "#0F172A",
} as const;

const CONFIDENCE: {
  key: Confidence;
  label: string;
  shortcut: string;
  tint: string;
  ink: string;
}[] = [
  { key: "again", label: "Again", shortcut: "1", tint: "#F7D9D6", ink: "#7A1F1F" },
  { key: "hard",  label: "Hard",  shortcut: "2", tint: "#F4E4C7", ink: "#7A4B0F" },
  { key: "good",  label: "Good",  shortcut: "3", tint: "#D9EED9", ink: "#1F5A2E" },
  { key: "easy",  label: "Easy",  shortcut: "4", tint: "#D6E7F7", ink: "#1E3A6B" },
];

const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const EASE_INOUT = [0.65, 0, 0.35, 1] as const;

/* ────────────────────────────────────────────────────────────────
 * Root
 * ──────────────────────────────────────────────────────────────── */

export function FlashcardsHome() {
  const { user } = useAuth();
  const { store, all, dueToday, rate } = useFlashcards(user?.id);
  const [genOpen, setGenOpen] = useState(false);
  const [shuffled, setShuffled] = useState(false);
  const [order, setOrder] = useState<Flashcard[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [reviewed, setReviewed] = useState(0);
  const [ramanOpen, setRamanOpen] = useState(false);

  // Build the review queue. Prefer cards due today; fall back to any
  // non-archived card so the surface always has something to teach.
  const queue = useMemo<Flashcard[]>(() => {
    const base = dueToday.length ? dueToday : all.filter((c) => !c.archived);
    return shuffled ? shuffleArr(base) : base;
  }, [dueToday, all, shuffled]);

  useEffect(() => {
    setOrder(queue);
    setIndex(0);
    setFlipped(false);
  }, [queue]);

  const current = order[index];
  const remaining = Math.max(0, order.length - index);

  const advance = useCallback(
    (dir: 1 | -1 = 1) => {
      setDirection(dir);
      setFlipped(false);
      setRamanOpen(false);
      setIndex((i) => Math.min(order.length, Math.max(0, i + dir)));
    },
    [order.length],
  );

  const handleRate = useCallback(
    (c: Confidence) => {
      if (!current) return;
      rate(current.id, c);
      setReviewed((n) => n + 1);
      advance(1);
    },
    [current, rate, advance],
  );

  // Keyboard shortcuts — space to flip, 1..4 to rate, ← → to navigate.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (!current) return;
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); setFlipped((f) => !f); return; }
      if (e.key === "ArrowRight") { e.preventDefault(); advance(1); return; }
      if (e.key === "ArrowLeft")  { e.preventDefault(); advance(-1); return; }
      if (flipped) {
        const hit = CONFIDENCE.find((c) => c.shortcut === e.key);
        if (hit) { e.preventDefault(); handleRate(hit.key); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, flipped, advance, handleRate]);

  return (
    <div className="min-h-dvh w-full" style={{ background: COLOR.bg, color: COLOR.ink }}>
      <TopBar
        reviewed={reviewed}
        remaining={remaining}
        onShuffle={() => { setShuffled((s) => !s); toast(shuffled ? "Order restored." : "Shuffled."); }}
        onGenerate={() => setGenOpen(true)}
        canShuffle={order.length > 1}
      />

      <main className="mx-auto max-w-[1400px] px-6 sm:px-10 lg:px-16 pb-24 pt-4 lg:pt-6">
        {current ? (
          <SplitStage
            card={current}
            flipped={flipped}
            direction={direction}
            reviewed={reviewed}
            remaining={remaining}
            ramanOpen={ramanOpen}
            onFlip={() => setFlipped((f) => !f)}
            onRate={handleRate}
            onRamanToggle={() => setRamanOpen((o) => !o)}
          />
        ) : (
          <EmptyStage onGenerate={() => setGenOpen(true)} hasAnyCard={all.length > 0} />
        )}
      </main>

      <GenerateSheet
        open={genOpen}
        userId={user?.id ?? ""}
        store={store}
        onClose={() => setGenOpen(false)}
      />
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
 * Top bar — pill, counter, shuffle
 * ──────────────────────────────────────────────────────────────── */

function TopBar(props: {
  reviewed: number;
  remaining: number;
  canShuffle: boolean;
  onShuffle: () => void;
  onGenerate: () => void;
}) {
  return (
    <header className="mx-auto max-w-[1400px] px-6 sm:px-10 lg:px-16 pt-8 lg:pt-10 flex items-center gap-3">
      <motion.span
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE_OUT }}
        className="text-[11px] font-semibold tracking-[0.22em] px-3 py-1.5 rounded-full"
        style={{ background: COLOR.pill, color: COLOR.ink }}
      >
        FLASHCARDS
      </motion.span>
      <div className="ml-auto flex items-center gap-2">
        <motion.button
          type="button"
          onClick={props.onGenerate}
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.97 }}
          transition={{ type: "spring", stiffness: 400, damping: 24 }}
          className="hidden sm:inline-flex items-center gap-2 h-10 px-4 rounded-full text-sm font-semibold"
          style={{ background: COLOR.pill, color: COLOR.ink }}
        >
          <Plus className="size-4" /> New set
        </motion.button>
        <motion.button
          type="button"
          onClick={props.onShuffle}
          disabled={!props.canShuffle}
          whileHover={{ y: -2, rotate: -8 }}
          whileTap={{ scale: 0.96 }}
          transition={{ type: "spring", stiffness: 400, damping: 22 }}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-full text-sm font-semibold disabled:opacity-40"
          style={{
            background: COLOR.navy,
            color: "#F7F4EE",
            boxShadow: "0 10px 24px -14px rgba(15,23,42,0.5)",
          }}
          aria-label="Shuffle"
        >
          <Shuffle className="size-4" />
          <span className="hidden sm:inline">Shuffle</span>
        </motion.button>
      </div>
    </header>
  );
}

/* ────────────────────────────────────────────────────────────────
 * Split stage — card left, copy right
 * ──────────────────────────────────────────────────────────────── */

function SplitStage(props: {
  card: Flashcard;
  flipped: boolean;
  direction: 1 | -1;
  reviewed: number;
  remaining: number;
  ramanOpen: boolean;
  onFlip: () => void;
  onRate: (c: Confidence) => void;
  onRamanToggle: () => void;
}) {
  return (
    <div className="mt-8 lg:mt-14 grid gap-10 lg:gap-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] items-center">
      <div className="min-w-0">
        <CardStage
          card={props.card}
          flipped={props.flipped}
          direction={props.direction}
          onFlip={props.onFlip}
          ramanOpen={props.ramanOpen}
          onRamanToggle={props.onRamanToggle}
          onRate={props.onRate}
        />
        <RatingRow disabled={!props.flipped} onRate={props.onRate} />
      </div>
      <CopyPanel
        reviewed={props.reviewed}
        remaining={props.remaining}
        onCta={props.onFlip}
        flipped={props.flipped}
      />
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
 * Card stage — 3D flip + enter/exit swipe transitions
 * ──────────────────────────────────────────────────────────────── */

const cardVariants: Variants = {
  enter: (dir: number) => ({ x: dir > 0 ? 60 : -60, opacity: 0, rotate: dir > 0 ? -3 : 3 }),
  center: { x: 0, opacity: 1, rotate: 0 },
  exit: (dir: number) => ({ x: dir > 0 ? -80 : 80, opacity: 0, rotate: dir > 0 ? 4 : -4 }),
};

function CardStage(props: {
  card: Flashcard;
  flipped: boolean;
  direction: 1 | -1;
  onFlip: () => void;
  ramanOpen: boolean;
  onRamanToggle: () => void;
  onRate: (c: Confidence) => void;
}) {
  const reduce = useReducedMotion();
  const dragRef = useRef<HTMLDivElement>(null);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) < 80) return;
    // Swipe = rate as "good" forward, "again" back. Kept intentionally
    // simple; deliberate rating is via the pills.
    if (info.offset.x < 0) props.onRate("good");
    else props.onRate("again");
  };

  return (
    <div className="relative">
      <AnimatePresence mode="wait" custom={props.direction} initial={false}>
        <motion.div
          key={props.card.id}
          custom={props.direction}
          variants={cardVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{
            x: { type: "spring", stiffness: 380, damping: 34 },
            opacity: { duration: 0.25, ease: EASE_OUT },
            rotate: { duration: 0.35, ease: EASE_OUT },
          }}
          className="w-full"
          style={{ perspective: 1200 }}
        >
          <motion.button
            ref={dragRef}
            type="button"
            onClick={props.onFlip}
            drag={reduce ? false : "x"}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.18}
            onDragEnd={onDragEnd}
            whileHover={reduce ? undefined : { y: -4, scale: 1.01 }}
            whileTap={reduce ? undefined : { scale: 0.985 }}
            transition={{ type: "spring", stiffness: 340, damping: 26 }}
            aria-label={props.flipped ? "Show question" : "Show answer"}
            className="relative w-full aspect-[16/11] sm:aspect-[16/10] rounded-[32px] outline-none focus-visible:ring-4 focus-visible:ring-[#0F172A]/15"
            style={{
              transformStyle: "preserve-3d",
              boxShadow: COLOR.cardShadow,
              background: "transparent",
              touchAction: "pan-y",
            }}
          >
            <motion.div
              className="relative size-full rounded-[32px]"
              animate={{ rotateY: props.flipped ? 180 : 0 }}
              transition={{ duration: 0.6, ease: EASE_INOUT }}
              style={{ transformStyle: "preserve-3d" }}
            >
              <CardFace side="front">
                <FrontContent title={cardTitle(props.card)} />
              </CardFace>
              <CardFace side="back">
                <BackContent
                  answer={cardAnswer(props.card)}
                  card={props.card}
                  ramanOpen={props.ramanOpen}
                  onRamanToggle={props.onRamanToggle}
                />
              </CardFace>
            </motion.div>
          </motion.button>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function CardFace(props: { side: "front" | "back"; children: React.ReactNode }) {
  return (
    <div
      className="absolute inset-0 rounded-[32px] p-8 sm:p-12 lg:p-14 grid place-items-center text-left"
      style={{
        background: COLOR.card,
        backfaceVisibility: "hidden",
        WebkitBackfaceVisibility: "hidden",
        transform: props.side === "back" ? "rotateY(180deg)" : undefined,
      }}
    >
      <div className="w-full max-w-[52ch] mx-auto">{props.children}</div>
    </div>
  );
}

function FrontContent({ title }: { title: string }) {
  return (
    <div className="text-center">
      <span
        className="inline-block text-[10px] font-semibold tracking-[0.22em] px-2.5 py-1 rounded-full mb-6"
        style={{ background: "rgba(11,18,32,0.08)", color: COLOR.ink }}
      >
        QUESTION
      </span>
      <h2
        className="font-heading font-semibold tracking-tight leading-[1.15] text-[clamp(1.75rem,3.4vw,3rem)]"
        style={{ color: COLOR.ink }}
      >
        {title}
      </h2>
      <p className="mt-6 text-sm" style={{ color: COLOR.inkMuted }}>
        Tap anywhere to flip
      </p>
    </div>
  );
}

function BackContent(props: {
  answer: string;
  card: Flashcard;
  ramanOpen: boolean;
  onRamanToggle: () => void;
}) {
  const related = props.card.topic ?? props.card.subject_id ?? null;
  return (
    <div>
      <span
        className="inline-block text-[10px] font-semibold tracking-[0.22em] px-2.5 py-1 rounded-full mb-4"
        style={{ background: "rgba(11,18,32,0.08)", color: COLOR.ink }}
      >
        ANSWER
      </span>
      <div
        className="font-heading font-semibold tracking-tight leading-[1.2] text-[clamp(1.35rem,2.6vw,2rem)] whitespace-pre-wrap"
        style={{ color: COLOR.ink }}
      >
        {props.answer}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {related ? (
          <span
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full"
            style={{ background: "rgba(11,18,32,0.08)", color: COLOR.ink }}
          >
            <Link2 className="size-3.5" /> {related}
          </span>
        ) : null}
        <motion.span
          onClick={(e) => { e.stopPropagation(); props.onRamanToggle(); }}
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.97 }}
          className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
          style={{ background: COLOR.navy, color: "#F7F4EE" }}
        >
          <Sparkles className="size-3.5" /> Ask Raman
        </motion.span>
      </div>

      <AnimatePresence initial={false}>
        {props.ramanOpen ? (
          <motion.div
            initial={{ opacity: 0, y: 8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: 4, height: 0 }}
            transition={{ duration: 0.35, ease: EASE_OUT }}
            className="overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <RamanActions card={props.card} />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
 * Rating row — premium segmented pills
 * ──────────────────────────────────────────────────────────────── */

function RatingRow(props: { disabled: boolean; onRate: (c: Confidence) => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2, duration: 0.5, ease: EASE_OUT }}
      className="mt-8 sm:mt-10 grid grid-cols-4 gap-2 sm:gap-3"
      aria-hidden={props.disabled}
    >
      {CONFIDENCE.map((c) => (
        <motion.button
          key={c.key}
          type="button"
          onClick={() => props.onRate(c.key)}
          disabled={props.disabled}
          whileHover={props.disabled ? undefined : { y: -2 }}
          whileTap={props.disabled ? undefined : { scale: 0.97 }}
          transition={{ type: "spring", stiffness: 420, damping: 26 }}
          className="group relative h-14 sm:h-16 rounded-full font-semibold text-sm sm:text-base disabled:opacity-40 disabled:cursor-not-allowed"
          style={{
            background: props.disabled ? COLOR.pill : c.tint,
            color: c.ink,
            boxShadow: props.disabled
              ? "none"
              : "0 8px 22px -14px rgba(15,23,42,0.35), inset 0 0 0 1px rgba(15,23,42,0.04)",
          }}
        >
          <span>{c.label}</span>
          <span
            className="hidden sm:inline-block absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold px-1.5 py-0.5 rounded-md"
            style={{ background: "rgba(15,23,42,0.08)", color: c.ink }}
          >
            {c.shortcut}
          </span>
        </motion.button>
      ))}
    </motion.div>
  );
}

/* ────────────────────────────────────────────────────────────────
 * Right panel — headline + benefits + CTA
 * ──────────────────────────────────────────────────────────────── */

function CopyPanel(props: {
  reviewed: number;
  remaining: number;
  onCta: () => void;
  flipped: boolean;
}) {
  const bullets = [
    { icon: <Brain className="size-4" />, text: "Spaced repetition tuned to how you actually forget." },
    { icon: <BookOpen className="size-4" />, text: "Cards drawn from your notes, chapters, and PYQs." },
    { icon: <Sparkles className="size-4" />, text: "Raman explains, examples, and remixes on demand." },
  ];
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1, duration: 0.6, ease: EASE_OUT }}
      className="max-w-[42ch]"
    >
      <h1
        className="font-heading font-semibold tracking-tight leading-[1.05] text-[clamp(2.25rem,4vw,3.5rem)]"
        style={{ color: COLOR.ink }}
      >
        A quieter way to remember what you learn.
      </h1>
      <p className="mt-5 text-base sm:text-lg" style={{ color: COLOR.inkMuted }}>
        Five focused minutes a day. Flip a card, rate honestly, and let the schedule do the heavy lifting.
      </p>
      <ul className="mt-8 space-y-3.5">
        {bullets.map((b, i) => (
          <motion.li
            key={i}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 + i * 0.08, duration: 0.45, ease: EASE_OUT }}
            className="flex items-start gap-3 text-sm sm:text-[15px]"
            style={{ color: COLOR.ink }}
          >
            <span
              className="mt-0.5 grid place-items-center size-7 rounded-full shrink-0"
              style={{ background: COLOR.pill, color: COLOR.navy }}
            >
              {b.icon}
            </span>
            <span>{b.text}</span>
          </motion.li>
        ))}
      </ul>

      <motion.button
        type="button"
        onClick={props.onCta}
        whileHover={{ y: -3 }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: "spring", stiffness: 360, damping: 24 }}
        className="mt-10 inline-flex items-center gap-2 h-14 px-7 rounded-full text-base font-semibold"
        style={{
          background: COLOR.navy,
          color: "#F7F4EE",
          boxShadow: "0 20px 40px -20px rgba(15,23,42,0.6)",
        }}
      >
        {props.flipped ? "Show question" : "Reveal answer"}
      </motion.button>

      <div className="mt-6 text-xs" style={{ color: COLOR.inkMuted }}>
        {props.reviewed} reviewed · {props.remaining} remaining · Space to flip
      </div>
    </motion.div>
  );
}

/* ────────────────────────────────────────────────────────────────
 * Raman actions — inline after flip
 * ──────────────────────────────────────────────────────────────── */

const RAMAN_ACTIONS: { id: RamanCardAction; label: string; emoji: string }[] = [
  { id: "explain",  label: "Explain this better",  emoji: "✨" },
  { id: "mnemonic", label: "Give me a memory trick", emoji: "🧠" },
  { id: "example",  label: "Show a real-life example", emoji: "📖" },
  { id: "why",      label: "Why is this the answer?", emoji: "🔗" },
  { id: "simplify", label: "Simplify further",     emoji: "➕" },
];

function RamanActions({ card }: { card: Flashcard }) {
  const [active, setActive] = useState<RamanCardAction | null>(null);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);

  async function run(action: RamanCardAction) {
    setActive(action);
    setLoading(true);
    setAnswer("");
    try {
      const res = (await ramanCardAction({
        data: {
          action,
          front: cardTitle(card),
          back: cardAnswer(card),
          subject: card.subject_id ?? card.topic ?? undefined,
        },
      })) as { content?: string };
      setAnswer(res?.content ?? "");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Raman couldn't reply.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="mt-5 rounded-2xl p-4 sm:p-5"
      style={{ background: "rgba(15,23,42,0.06)" }}
    >
      <div className="flex flex-wrap gap-2">
        {RAMAN_ACTIONS.map((a) => (
          <motion.button
            key={a.id}
            type="button"
            onClick={() => run(a.id)}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            className="text-xs sm:text-sm font-semibold px-3 py-1.5 rounded-full"
            style={{
              background: active === a.id ? COLOR.navy : "#FFFFFF",
              color: active === a.id ? "#F7F4EE" : COLOR.ink,
              boxShadow: "0 4px 12px -8px rgba(15,23,42,0.25)",
            }}
          >
            <span className="mr-1">{a.emoji}</span>
            {a.label}
          </motion.button>
        ))}
      </div>

      <AnimatePresence initial={false}>
        {(loading || answer) ? (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE_OUT }}
            className="mt-4 text-sm leading-relaxed whitespace-pre-wrap"
            style={{ color: COLOR.ink }}
          >
            {loading ? "Raman is thinking…" : answer}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
 * Empty state
 * ──────────────────────────────────────────────────────────────── */

function EmptyStage({ onGenerate, hasAnyCard }: { onGenerate: () => void; hasAnyCard: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EASE_OUT }}
      className="mt-16 lg:mt-24 grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] items-center"
    >
      <div
        className="aspect-[16/11] sm:aspect-[16/10] rounded-[32px] grid place-items-center"
        style={{ background: COLOR.card, boxShadow: COLOR.cardShadow }}
      >
        <div className="text-center px-8">
          <span
            className="inline-block text-[10px] font-semibold tracking-[0.22em] px-2.5 py-1 rounded-full mb-5"
            style={{ background: "rgba(11,18,32,0.08)", color: COLOR.ink }}
          >
            NO CARDS YET
          </span>
          <p
            className="font-heading font-semibold tracking-tight leading-[1.15] text-[clamp(1.75rem,3vw,2.5rem)]"
            style={{ color: COLOR.ink }}
          >
            Your first card is one topic away.
          </p>
        </div>
      </div>
      <div>
        <h1
          className="font-heading font-semibold tracking-tight leading-[1.05] text-[clamp(2rem,3.6vw,3rem)]"
          style={{ color: COLOR.ink }}
        >
          {hasAnyCard ? "Nothing due today." : "Start with your first study set."}
        </h1>
        <p className="mt-5 text-base sm:text-lg" style={{ color: COLOR.inkMuted }}>
          Type any topic — a chapter, a concept, a definition you keep forgetting — and Raman drafts a set in seconds.
        </p>
        <motion.button
          type="button"
          onClick={onGenerate}
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.98 }}
          className="mt-8 inline-flex items-center gap-2 h-14 px-7 rounded-full text-base font-semibold"
          style={{ background: COLOR.navy, color: "#F7F4EE", boxShadow: "0 20px 40px -20px rgba(15,23,42,0.6)" }}
        >
          <Wand2 className="size-4" /> Generate flashcards
        </motion.button>
      </div>
    </motion.div>
  );
}

/* ────────────────────────────────────────────────────────────────
 * Utils
 * ──────────────────────────────────────────────────────────────── */

function shuffleArr<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Reserved for future closable inline sheets; keeps X import used.
export const _X = X;
