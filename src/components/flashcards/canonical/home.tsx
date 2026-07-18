/**
 * Flashcards — Experience V3.
 *
 * A signature learning surface. When cards are due, the review is
 * front and centre — no marketing chrome. Card behaves like a real
 * object (idle float, cursor parallax, lighting response, edge glow
 * during flip). Rating flows in one continuous motion: pulse → slide
 * out → next card springs in → progress ticks. When the session is
 * complete, the surface celebrates rather than clears. When nothing
 * is due, the student is congratulated instead of shown a dashboard.
 *
 * Motion is owned by framer-motion. Nothing appears instantly.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type PanInfo,
  type Variants,
} from "framer-motion";
import {
  BookOpen,
  Brain,
  FileText,
  GraduationCap,
  HelpCircle,
  Link2,
  MessageSquare,
  NotebookPen,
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
import { GenerateSheet, type GenerateSource } from "./generate-sheet";
import {
  buildIntelligentSession,
  computeReflection,
  deriveRibbon,
  findRelated,
  StruggleTracker,
  type Reflection,
  type SessionPlan,
  type StruggleSignal,
} from "@/lib/flashcards/v4";

/* ────────────────────────────────────────────────────────────────
 * Palette — locked to the reference. Warm off-white, pastel cyan,
 * deep navy, black type. No gradients, no neon, no glass.
 * ──────────────────────────────────────────────────────────────── */

const COLOR = {
  bg: "#F7F4EE",
  card: "#BFEFF2",
  cardEdge: "#8FD9DE",
  cardShadow:
    "0 40px 80px -30px rgba(15, 30, 60, 0.28), 0 12px 30px -12px rgba(15,30,60,0.14)",
  cardShadowLift:
    "0 60px 100px -30px rgba(15, 30, 60, 0.34), 0 18px 40px -18px rgba(15,30,60,0.18)",
  ink: "#0B1220",
  inkMuted: "#5B667A",
  navy: "#0F172A",
  pill: "#EEE9DF",
  pillBar: "#E4DED0",
} as const;

const CONFIDENCE: {
  key: Confidence;
  label: string;
  shortcut: string;
  tint: string;
  ink: string;
  minutes: number; // used to estimate remaining time
}[] = [
  { key: "again", label: "Again", shortcut: "1", tint: "#F7D9D6", ink: "#7A1F1F", minutes: 0.5 },
  { key: "hard",  label: "Hard",  shortcut: "2", tint: "#F4E4C7", ink: "#7A4B0F", minutes: 0.5 },
  { key: "good",  label: "Good",  shortcut: "3", tint: "#D9EED9", ink: "#1F5A2E", minutes: 0.5 },
  { key: "easy",  label: "Easy",  shortcut: "4", tint: "#D6E7F7", ink: "#1E3A6B", minutes: 0.5 },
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
  const [genSource, setGenSource] = useState<GenerateSource>("concept");
  const [shuffled, setShuffled] = useState(false);
  const [order, setOrder] = useState<Flashcard[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [reviewed, setReviewed] = useState(0);
  const [ramanOpen, setRamanOpen] = useState(false);
  const [pulse, setPulse] = useState<Confidence | null>(null);
  const [sessionTotal, setSessionTotal] = useState(0);
  const [sessionDone, setSessionDone] = useState(false);
  const [retention, setRetention] = useState(0);
  const [struggle, setStruggle] = useState<StruggleSignal | null>(null);
  const struggleRef = useRef(new StruggleTracker());
  const historyRef = useRef<{ card: Flashcard; confidence: Confidence }[]>([]);
  const [reflection, setReflection] = useState<Reflection | null>(null);

  // Assemble the session with a real rationale — never random.
  const plan = useMemo<SessionPlan>(() => {
    const base = buildIntelligentSession(dueToday);
    return shuffled ? { ...base, cards: shuffleArr(base.cards) } : base;
  }, [dueToday, shuffled]);

  useEffect(() => {
    setOrder(plan.cards);
    setSessionTotal(plan.cards.length);
    setIndex(0);
    setFlipped(false);
    setReviewed(0);
    setSessionDone(false);
    setReflection(null);
    struggleRef.current.reset();
    historyRef.current = [];
  }, [plan]);

  const current = order[index];
  const remaining = Math.max(0, order.length - index);

  const openGenerate = useCallback((source: GenerateSource = "concept") => {
    setGenSource(source);
    setGenOpen(true);
  }, []);

  const advance = useCallback(() => {
    setFlipped(false);
    setRamanOpen(false);
    setIndex((i) => {
      const next = i + 1;
      if (next >= order.length && order.length > 0) {
        setReflection(computeReflection(historyRef.current));
        setSessionDone(true);
      }
      return Math.min(order.length, next);
    });
  }, [order.length]);

  const handleRate = useCallback(
    (c: Confidence) => {
      if (!current) return;
      setPulse(c);
      const scored = c === "easy" ? 100 : c === "good" ? 88 : c === "hard" ? 70 : 45;
      rate(current.id, c);
      historyRef.current.push({ card: current, confidence: c });
      setReviewed((n) => n + 1);
      setRetention((prev) => {
        const seen = reviewed;
        return seen === 0 ? scored : Math.round((prev * seen + scored) / (seen + 1));
      });
      setDirection(1);
      const sig = struggleRef.current.record(current, c);
      // Let the pulse breathe before advancing so it reads as one motion.
      window.setTimeout(() => {
        setPulse(null);
        if (sig) {
          setStruggle(sig);
        } else {
          advance();
        }
      }, 180);
    },
    [current, rate, advance, reviewed],
  );

  // Keyboard shortcuts — space/enter to flip, 1..4 to rate, ← → nav, Esc close.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "Escape") {
        if (genOpen) { setGenOpen(false); return; }
        if (struggle) { setStruggle(null); return; }
        if (ramanOpen) { setRamanOpen(false); return; }
      }
      if (!current) return;
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); setFlipped((f) => !f); return; }
      if (e.key === "ArrowRight") { e.preventDefault(); setDirection(1); advance(); return; }
      if (e.key === "ArrowLeft")  {
        e.preventDefault();
        setDirection(-1);
        setFlipped(false);
        setRamanOpen(false);
        setIndex((i) => Math.max(0, i - 1));
        return;
      }
      if (flipped) {
        const hit = CONFIDENCE.find((c) => c.shortcut === e.key);
        if (hit) { e.preventDefault(); handleRate(hit.key); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, flipped, advance, handleRate, genOpen, ramanOpen, struggle]);

  const hasSession = order.length > 0 && !sessionDone;
  const showComplete = sessionDone && sessionTotal > 0;
  const showEmpty = !hasSession && !showComplete;

  return (
    <div className="min-h-dvh w-full" style={{ background: COLOR.bg, color: COLOR.ink }}>
      <TopBar
        onShuffle={() => {
          setShuffled((s) => !s);
          toast(shuffled ? "Order restored." : "Shuffled.");
        }}
        onGenerate={() => openGenerate("concept")}
        canShuffle={order.length > 1 && hasSession}
        showShuffle={hasSession}
      />

      <main className="mx-auto max-w-[1400px] px-6 sm:px-10 lg:px-16 pb-24 pt-4 lg:pt-6">
        <AnimatePresence mode="wait">
          {hasSession && current ? (
            <motion.div
              key="review"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
            >
              <SplitStage
                card={current}
                all={all}
                upcoming={order.slice(index + 1, index + 4)}
                plan={plan}
                flipped={flipped}
                direction={direction}
                reviewed={reviewed}
                remaining={remaining}
                total={sessionTotal}
                ramanOpen={ramanOpen}
                pulse={pulse}
                onFlip={() => setFlipped((f) => !f)}
                onRate={handleRate}
                onRamanToggle={() => setRamanOpen((o) => !o)}
                onTestAgain={() => {
                  // Requeue current card at the end and advance.
                  setOrder((prev) => {
                    const next = prev.slice();
                    const [c] = next.splice(index, 1);
                    if (c) next.push(c);
                    return next;
                  });
                  setSessionTotal((n) => n + 1);
                  setRamanOpen(false);
                  setFlipped(false);
                  toast("Card requeued.");
                }}
              />
            </motion.div>
          ) : showComplete ? (
            <SessionReflection
              key="complete"
              total={sessionTotal}
              retention={retention}
              reflection={reflection}
              onContinue={() => openGenerate("concept")}
            />
          ) : showEmpty ? (
            <CaughtUp
              key="empty"
              hasAnyCard={all.length > 0}
              onGenerate={() => openGenerate("concept")}
              onExploreWeak={() => openGenerate("weak")}
            />
          ) : null}
        </AnimatePresence>
      </main>

      <StruggleSheet
        signal={struggle}
        onClose={() => {
          setStruggle(null);
          advance();
        }}
        onAction={(kind) => {
          if (struggle) struggleRef.current.acknowledge(struggle.conceptKey);
          setStruggle(null);
          if (kind === "practice") {
            // Requeue at the end for another pass.
            setOrder((prev) => {
              const next = prev.slice();
              const [c] = next.splice(index, 1);
              if (c) next.push(c);
              return next;
            });
            setSessionTotal((n) => n + 1);
            setFlipped(false);
          } else if (kind === "explain" || kind === "mnemonic") {
            setRamanOpen(true);
          } else {
            advance();
          }
        }}
      />

      <GenerateSheet
        open={genOpen}
        source={genSource}
        userId={user?.id ?? ""}
        store={store}
        onClose={() => setGenOpen(false)}
      />
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
 * Top bar
 * ──────────────────────────────────────────────────────────────── */

function TopBar(props: {
  canShuffle: boolean;
  showShuffle: boolean;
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
          <Sparkles className="size-4" /> New cards
        </motion.button>
        {props.showShuffle ? (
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
        ) : null}
      </div>
    </header>
  );
}

/* ────────────────────────────────────────────────────────────────
 * Split stage — card left, session progress right
 * ──────────────────────────────────────────────────────────────── */

function SplitStage(props: {
  card: Flashcard;
  all: Flashcard[];
  upcoming: Flashcard[];
  plan: SessionPlan;
  flipped: boolean;
  direction: 1 | -1;
  reviewed: number;
  remaining: number;
  total: number;
  ramanOpen: boolean;
  pulse: Confidence | null;
  onFlip: () => void;
  onRate: (c: Confidence) => void;
  onRamanToggle: () => void;
  onTestAgain: () => void;
}) {
  const related = useMemo(() => findRelated(props.all, props.card), [props.all, props.card]);
  return (
    <div className="mt-8 lg:mt-14 grid gap-10 lg:gap-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] items-start">
      <div className="min-w-0">
        <ContextHeader card={props.card} />
        <CardStage
          card={props.card}
          flipped={props.flipped}
          direction={props.direction}
          onFlip={props.onFlip}
          ramanOpen={props.ramanOpen}
          onRamanToggle={props.onRamanToggle}
          onTestAgain={props.onTestAgain}
          related={related}
        />
        <RatingRow
          disabled={!props.flipped}
          onRate={props.onRate}
          pulse={props.pulse}
        />
      </div>
      <SessionPanel
        reviewed={props.reviewed}
        remaining={props.remaining}
        total={props.total}
        upcoming={props.upcoming}
        plan={props.plan}
        onCta={props.onFlip}
        flipped={props.flipped}
      />
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
 * Card stage — 3D flip, idle float, cursor parallax, edge highlight
 * ──────────────────────────────────────────────────────────────── */

const cardVariants: Variants = {
  enter: (dir: number) => ({ x: dir > 0 ? 80 : -80, opacity: 0, rotate: dir > 0 ? -3 : 3 }),
  center: { x: 0, opacity: 1, rotate: 0 },
  exit: (dir: number) => ({ x: dir > 0 ? -110 : 110, opacity: 0, rotate: dir > 0 ? 5 : -5 }),
};

function CardStage(props: {
  card: Flashcard;
  flipped: boolean;
  direction: 1 | -1;
  onFlip: () => void;
  ramanOpen: boolean;
  onRamanToggle: () => void;
  onTestAgain: () => void;
  related: Flashcard[];
}) {
  const reduce = useReducedMotion();

  // Cursor parallax — subtle tilt driven by pointer position.
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rx = useSpring(useTransform(py, [0, 1], [6, -6]), { stiffness: 120, damping: 18 });
  const ry = useSpring(useTransform(px, [0, 1], [-8, 8]), { stiffness: 120, damping: 18 });
  const lightX = useTransform(px, [0, 1], ["18%", "82%"]);
  const lightY = useTransform(py, [0, 1], ["18%", "82%"]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) < 80) return;
    if (info.offset.x < 0) props.onFlip();
    else props.onFlip();
  };

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reduce) return;
    const el = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - el.left) / el.width);
    py.set((e.clientY - el.top) / el.height);
  }
  function onPointerLeave() {
    px.set(0.5);
    py.set(0.5);
  }

  return (
    <div className="relative" onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>
      <AnimatePresence mode="wait" custom={props.direction} initial={false}>
        <motion.div
          key={props.card.id}
          custom={props.direction}
          variants={cardVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{
            x: { type: "spring", stiffness: 340, damping: 32 },
            opacity: { duration: 0.28, ease: EASE_OUT },
            rotate: { duration: 0.35, ease: EASE_OUT },
          }}
          className="w-full"
          style={{ perspective: 1400 }}
        >
          {/* Idle float wrapper */}
          <motion.div
            animate={reduce ? undefined : { y: [0, -6, 0] }}
            transition={reduce ? undefined : { duration: 6, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformStyle: "preserve-3d" }}
          >
            <motion.button
              type="button"
              onClick={props.onFlip}
              drag={reduce ? false : "x"}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.16}
              onDragEnd={onDragEnd}
              whileHover={reduce ? undefined : { y: -4 }}
              whileTap={reduce ? undefined : { scale: 0.985 }}
              transition={{ type: "spring", stiffness: 340, damping: 26 }}
              aria-label={props.flipped ? "Show question" : "Show answer"}
              className="relative w-full aspect-[16/11] sm:aspect-[16/10] rounded-[32px] outline-none focus-visible:ring-4 focus-visible:ring-[#0F172A]/15"
              style={{
                transformStyle: "preserve-3d",
                boxShadow: COLOR.cardShadow,
                background: "transparent",
                touchAction: "pan-y",
                rotateX: reduce ? 0 : rx,
                rotateY: reduce ? 0 : ry,
              }}
            >
              {/* Flip layer */}
              <motion.div
                className="relative size-full rounded-[32px]"
                animate={{ rotateY: props.flipped ? 180 : 0 }}
                transition={{ duration: 0.6, ease: EASE_INOUT }}
                style={{ transformStyle: "preserve-3d" }}
              >
                <CardFace side="front" lightX={lightX} lightY={lightY}>
                  <FrontContent title={cardTitle(props.card)} />
                </CardFace>
                <CardFace side="back" lightX={lightX} lightY={lightY}>
                  <BackContent
                    answer={cardAnswer(props.card)}
                    card={props.card}
                    ramanOpen={props.ramanOpen}
                    onRamanToggle={props.onRamanToggle}
                    onTestAgain={props.onTestAgain}
                    related={props.related}
                  />
                </CardFace>
              </motion.div>
            </motion.button>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function CardFace(props: {
  side: "front" | "back";
  children: React.ReactNode;
  lightX: import("framer-motion").MotionValue<string>;
  lightY: import("framer-motion").MotionValue<string>;
}) {
  return (
    <div
      className="absolute inset-0 rounded-[32px] p-8 sm:p-12 lg:p-14 grid place-items-center text-left overflow-hidden"
      style={{
        background: COLOR.card,
        backfaceVisibility: "hidden",
        WebkitBackfaceVisibility: "hidden",
        transform: props.side === "back" ? "rotateY(180deg)" : undefined,
        boxShadow: `inset 0 0 0 1px ${COLOR.cardEdge}55, inset 0 -30px 60px -40px rgba(15,30,60,0.25)`,
      }}
    >
      {/* Lighting layer follows cursor */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(600px circle at var(--lx) var(--ly), rgba(255,255,255,0.55), rgba(255,255,255,0) 45%)`,
          ["--lx" as string]: props.lightX,
          ["--ly" as string]: props.lightY,
          mixBlendMode: "soft-light",
        }}
      />
      <div className="w-full max-w-[52ch] mx-auto relative">{props.children}</div>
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
        Tap anywhere to flip · Space
      </p>
    </div>
  );
}

function BackContent(props: {
  answer: string;
  card: Flashcard;
  ramanOpen: boolean;
  onRamanToggle: () => void;
  onTestAgain: () => void;
  related: Flashcard[];
}) {
  const topic = props.card.topic ?? null;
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
        {topic ? (
          <span
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full"
            style={{ background: "rgba(11,18,32,0.08)", color: COLOR.ink }}
          >
            <Link2 className="size-3.5" /> {topic}
          </span>
        ) : null}
        {props.related.slice(0, 3).map((r) => (
          <span
            key={r.id}
            title="Related memory"
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full max-w-[220px] truncate"
            style={{ background: "rgba(11,18,32,0.05)", color: COLOR.inkMuted }}
          >
            <Link2 className="size-3.5 shrink-0" />
            <span className="truncate">{cardTitle(r)}</span>
          </span>
        ))}
        <motion.button
          type="button"
          onClick={(e) => { e.stopPropagation(); props.onRamanToggle(); }}
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.97 }}
          className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
          style={{ background: COLOR.navy, color: "#F7F4EE" }}
        >
          <Sparkles className="size-3.5" /> {props.ramanOpen ? "Close Raman" : "Need more help?"}
        </motion.button>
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
            <RamanActions card={props.card} onTestAgain={props.onTestAgain} />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
 * Rating row — instant response, success pulse
 * ──────────────────────────────────────────────────────────────── */

function RatingRow(props: {
  disabled: boolean;
  onRate: (c: Confidence) => void;
  pulse: Confidence | null;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2, duration: 0.5, ease: EASE_OUT }}
      className="mt-8 sm:mt-10 grid grid-cols-4 gap-2 sm:gap-3"
      aria-hidden={props.disabled}
    >
      {CONFIDENCE.map((c) => {
        const pulsing = props.pulse === c.key;
        return (
          <motion.button
            key={c.key}
            type="button"
            onClick={() => props.onRate(c.key)}
            disabled={props.disabled}
            whileHover={props.disabled ? undefined : { y: -2 }}
            whileTap={props.disabled ? undefined : { scale: 0.96 }}
            animate={pulsing ? { scale: [1, 1.06, 1] } : { scale: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 24 }}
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
            <AnimatePresence>
              {pulsing ? (
                <motion.span
                  aria-hidden
                  className="absolute inset-0 rounded-full"
                  initial={{ opacity: 0.45, scale: 0.9 }}
                  animate={{ opacity: 0, scale: 1.25 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.45, ease: EASE_OUT }}
                  style={{ background: c.ink, mixBlendMode: "soft-light" }}
                />
              ) : null}
            </AnimatePresence>
          </motion.button>
        );
      })}
    </motion.div>
  );
}

/* ────────────────────────────────────────────────────────────────
 * Session panel — headline + animated progress
 * ──────────────────────────────────────────────────────────────── */

function SessionPanel(props: {
  reviewed: number;
  remaining: number;
  total: number;
  upcoming: Flashcard[];
  plan: SessionPlan;
  onCta: () => void;
  flipped: boolean;
}) {
  const pct = props.total > 0 ? Math.min(100, Math.round((props.reviewed / props.total) * 100)) : 0;
  const minutesLeft = Math.max(1, Math.round(props.remaining * 0.5));

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1, duration: 0.6, ease: EASE_OUT }}
      className="max-w-[44ch]"
    >
      <span
        className="inline-block text-[11px] font-semibold tracking-[0.22em] px-3 py-1.5 rounded-full mb-5"
        style={{ background: COLOR.pill, color: COLOR.ink }}
      >
        TODAY'S SESSION
      </span>
      <h1
        className="font-heading font-semibold tracking-tight leading-[1.05] text-[clamp(2rem,3.6vw,3rem)]"
        style={{ color: COLOR.ink }}
      >
        {props.flipped ? "How well did you know it?" : "Try to recall, then flip."}
      </h1>

      {props.plan.reasons.length > 0 ? (
        <ul className="mt-5 flex flex-wrap gap-2 text-sm" style={{ color: COLOR.inkMuted }}>
          {props.plan.reasons.slice(0, 4).map((r, i) => (
            <li
              key={i}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full"
              style={{ background: "rgba(11,18,32,0.05)", color: COLOR.ink }}
            >
              <span aria-hidden>{r.icon}</span>
              <span>{r.label}</span>
            </li>
          ))}
        </ul>
      ) : null}



      <div className="mt-8">
        <div
          className="h-2.5 rounded-full overflow-hidden"
          style={{ background: COLOR.pillBar }}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={props.total}
          aria-valuenow={props.reviewed}
        >
          <motion.div
            className="h-full rounded-full"
            style={{ background: COLOR.navy }}
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ type: "spring", stiffness: 160, damping: 24 }}
          />
        </div>
        <div className="mt-3 flex items-baseline justify-between">
          <div className="text-2xl font-heading font-semibold" style={{ color: COLOR.ink }}>
            <AnimatedNumber value={props.reviewed} /> <span style={{ color: COLOR.inkMuted }}>/ {props.total}</span>
          </div>
          <div className="text-xs" style={{ color: COLOR.inkMuted }}>
            {props.remaining} left · ~{minutesLeft} min
          </div>
        </div>
      </div>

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
        Space to flip · 1–4 to rate · ← → to navigate
      </div>
    </motion.div>
  );
}

function AnimatedNumber({ value }: { value: number }) {
  return (
    <motion.span
      key={value}
      initial={{ y: 8, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.3, ease: EASE_OUT }}
      className="inline-block tabular-nums"
    >
      {value}
    </motion.span>
  );
}

/* ────────────────────────────────────────────────────────────────
 * Raman actions — inline after flip
 * ──────────────────────────────────────────────────────────────── */

const RAMAN_ACTIONS: {
  id: RamanCardAction | "test-again";
  label: string;
  emoji: string;
}[] = [
  { id: "explain",   label: "Explain differently", emoji: "✨" },
  { id: "mnemonic",  label: "Memory trick",        emoji: "🧠" },
  { id: "example",   label: "Real example",        emoji: "📖" },
  { id: "why",       label: "Connect concepts",    emoji: "🔗" },
  { id: "test-again",label: "Test me again",       emoji: "🎯" },
];

function RamanActions({ card, onTestAgain }: { card: Flashcard; onTestAgain: () => void }) {
  const [active, setActive] = useState<RamanCardAction | null>(null);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);

  async function run(id: (typeof RAMAN_ACTIONS)[number]["id"]) {
    if (id === "test-again") { onTestAgain(); return; }
    setActive(id);
    setLoading(true);
    setAnswer("");
    try {
      const res = (await ramanCardAction({
        data: {
          action: id,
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
    <div className="mt-5 rounded-2xl p-4 sm:p-5" style={{ background: "rgba(15,23,42,0.06)" }}>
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
 * Caught-up celebration (nothing due)
 * ──────────────────────────────────────────────────────────────── */

function CaughtUp(props: {
  hasAnyCard: boolean;
  onGenerate: () => void;
  onExploreWeak: () => void;
}) {
  const tiles = [
    {
      icon: <Wand2 className="size-5" />,
      title: "Generate new cards",
      copy: "Turn any topic into a study set.",
      onClick: props.onGenerate,
      primary: true,
    },
    {
      icon: <Brain className="size-5" />,
      title: "Explore weak concepts",
      copy: "Raman surfaces what you've been forgetting.",
      onClick: props.onExploreWeak,
    },
    {
      icon: <MessageSquare className="size-5" />,
      title: "Ask Raman",
      copy: "Talk through anything on your mind.",
      onClick: () => {
        if (typeof window !== "undefined") window.location.href = "/ask-raman";
      },
    },
  ];
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EASE_OUT }}
      className="mt-16 lg:mt-24 max-w-[900px] mx-auto text-center"
    >
      <div className="text-5xl mb-6" aria-hidden>🎉</div>
      <h1
        className="font-heading font-semibold tracking-tight leading-[1.05] text-[clamp(2.25rem,4vw,3.5rem)]"
        style={{ color: COLOR.ink }}
      >
        {props.hasAnyCard ? "You're all caught up." : "A fresh start."}
      </h1>
      <p
        className="mt-4 text-base sm:text-lg max-w-[46ch] mx-auto"
        style={{ color: COLOR.inkMuted }}
      >
        {props.hasAnyCard
          ? "Your memory is in great shape. Come back tomorrow — or keep the momentum going."
          : "Type any topic and Raman drafts your first set in seconds."}
      </p>
      <div className="mt-10 grid gap-3 sm:grid-cols-3">
        {tiles.map((t, i) => (
          <motion.button
            key={i}
            type="button"
            onClick={t.onClick}
            whileHover={{ y: -4 }}
            whileTap={{ scale: 0.98 }}
            transition={{ type: "spring", stiffness: 340, damping: 24 }}
            className="text-left p-5 rounded-2xl"
            style={{
              background: t.primary ? COLOR.card : "#FFFFFF",
              boxShadow: "0 12px 26px -18px rgba(15,23,42,0.25), inset 0 0 0 1px rgba(15,23,42,0.05)",
            }}
          >
            <div
              className="size-10 rounded-xl grid place-items-center mb-4"
              style={{ background: t.primary ? "#FFFFFF" : COLOR.pill, color: COLOR.navy }}
            >
              {t.icon}
            </div>
            <div className="font-heading text-lg font-semibold" style={{ color: COLOR.ink }}>{t.title}</div>
            <div className="text-sm mt-1" style={{ color: COLOR.inkMuted }}>{t.copy}</div>
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
}

/* ────────────────────────────────────────────────────────────────
 * Session complete — celebrate
 * ──────────────────────────────────────────────────────────────── */

function SessionComplete(props: { total: number; retention: number; onGenerate: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EASE_OUT }}
      className="relative mt-16 lg:mt-24 max-w-[720px] mx-auto text-center"
    >
      <Confetti />
      <div className="text-5xl mb-6" aria-hidden>✨</div>
      <h1
        className="font-heading font-semibold tracking-tight leading-[1.05] text-[clamp(2.25rem,4vw,3.5rem)]"
        style={{ color: COLOR.ink }}
      >
        Great work.
      </h1>
      <p className="mt-4 text-base sm:text-lg" style={{ color: COLOR.inkMuted }}>
        You reviewed <span style={{ color: COLOR.ink }} className="font-semibold">{props.total} cards</span>.
      </p>
      <div className="mt-10 grid grid-cols-3 gap-3 max-w-[520px] mx-auto">
        <Stat label="Reviewed" value={`${props.total}`} />
        <Stat label="Retention" value={`${props.retention}%`} />
        <Stat label="Next review" value="Tomorrow" />
      </div>
      <p className="mt-8 text-sm" style={{ color: COLOR.inkMuted }}>
        Keep the streak alive 🔥
      </p>
      <motion.button
        type="button"
        onClick={props.onGenerate}
        whileHover={{ y: -3 }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: "spring", stiffness: 360, damping: 24 }}
        className="mt-8 inline-flex items-center gap-2 h-12 px-6 rounded-full text-sm font-semibold"
        style={{
          background: COLOR.navy,
          color: "#F7F4EE",
          boxShadow: "0 20px 40px -20px rgba(15,23,42,0.6)",
        }}
      >
        <Wand2 className="size-4" /> Add more cards
      </motion.button>
    </motion.div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="p-4 rounded-2xl"
      style={{ background: "#FFFFFF", boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.06)" }}
    >
      <div className="font-heading text-xl sm:text-2xl font-semibold" style={{ color: COLOR.ink }}>{value}</div>
      <div className="text-[11px] font-semibold tracking-[0.16em] mt-1" style={{ color: COLOR.inkMuted }}>
        {label.toUpperCase()}
      </div>
    </div>
  );
}

function Confetti() {
  const reduce = useReducedMotion();
  const pieces = useRef(
    Array.from({ length: 22 }).map((_, i) => ({
      id: i,
      x: (i / 22) * 100,
      delay: (i % 6) * 0.05,
      hue: ["#BFEFF2", "#F4E4C7", "#D9EED9", "#F7D9D6", "#D6E7F7"][i % 5],
      rotate: (i * 37) % 360,
    })),
  ).current;
  if (reduce) return null;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-4 h-40 overflow-hidden">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          initial={{ y: -20, opacity: 0, rotate: p.rotate }}
          animate={{ y: 160, opacity: [0, 1, 1, 0], rotate: p.rotate + 220 }}
          transition={{ duration: 2.4, delay: p.delay, ease: "easeOut" }}
          className="absolute top-0 block w-2 h-3 rounded-sm"
          style={{ left: `${p.x}%`, background: p.hue }}
        />
      ))}
    </div>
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

// Keep unused imports referenced for future work (documentation, side panels).
export const _icons = { X, FileText, NotebookPen, GraduationCap, HelpCircle, BookOpen };

/* ────────────────────────────────────────────────────────────────
 * V4 — Context header, struggle intervention, reflection
 * ──────────────────────────────────────────────────────────────── */

function ContextHeader({ card }: { card: Flashcard }) {
  const ribbon = useMemo(() => deriveRibbon(card), [card]);
  const crumbs = [card.subject_id, card.chapter_id, card.topic].filter(Boolean) as string[];
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
      <span
        className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide px-3 py-1.5 rounded-full"
        style={{ background: "rgba(11,18,32,0.08)", color: COLOR.ink }}
      >
        <span aria-hidden>{ribbon.icon}</span> {ribbon.text}
      </span>
      {crumbs.length ? (
        <span className="text-xs truncate max-w-[60ch]" style={{ color: COLOR.inkMuted }}>
          {crumbs.join(" › ")}
        </span>
      ) : null}
    </div>
  );
}

const STRUGGLE_OPTIONS: { kind: "explain" | "mnemonic" | "practice" | "skip"; label: string; emoji: string }[] = [
  { kind: "explain",  label: "Explain it differently", emoji: "✨" },
  { kind: "mnemonic", label: "Give me a memory trick", emoji: "🧠" },
  { kind: "practice", label: "Practise again in a bit", emoji: "🎯" },
  { kind: "skip",     label: "Skip for now",           emoji: "⏭️" },
];

function StruggleSheet(props: {
  signal: StruggleSignal | null;
  onClose: () => void;
  onAction: (kind: "explain" | "mnemonic" | "practice" | "skip") => void;
}) {
  return (
    <AnimatePresence>
      {props.signal ? (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-end sm:place-items-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button
            aria-label="Close"
            onClick={props.onClose}
            className="absolute inset-0 cursor-default"
            style={{ background: "rgba(11,18,32,0.35)" }}
          />
          <motion.div
            role="dialog"
            aria-label="Raman is here to help"
            className="relative w-full max-w-[520px] rounded-3xl p-7"
            initial={{ y: 30, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 20, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            style={{ background: COLOR.card, boxShadow: "0 40px 80px -30px rgba(15,23,42,0.35)" }}
          >
            <div className="text-3xl mb-2" aria-hidden>🫶</div>
            <h3 className="font-heading text-2xl font-semibold" style={{ color: COLOR.ink }}>
              This one keeps slipping.
            </h3>
            <p className="mt-2 text-sm" style={{ color: COLOR.inkMuted }}>
              You've marked it "Again" three times. Let Raman try a different angle.
            </p>
            <div className="mt-6 grid gap-2">
              {STRUGGLE_OPTIONS.map((o) => (
                <motion.button
                  key={o.kind}
                  type="button"
                  onClick={() => props.onAction(o.kind)}
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  className="w-full text-left inline-flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-medium"
                  style={{ background: "rgba(11,18,32,0.05)", color: COLOR.ink }}
                >
                  <span aria-hidden className="text-lg">{o.emoji}</span>
                  {o.label}
                </motion.button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function SessionReflection(props: {
  total: number;
  retention: number;
  reflection: Reflection | null;
  onContinue: () => void;
}) {
  const r = props.reflection;
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EASE_OUT }}
      className="relative mt-16 lg:mt-24 max-w-[720px] mx-auto text-center"
    >
      <Confetti />
      <div className="text-5xl mb-6" aria-hidden>✨</div>
      <h1
        className="font-heading font-semibold tracking-tight leading-[1.05] text-[clamp(2.25rem,4vw,3.5rem)]"
        style={{ color: COLOR.ink }}
      >
        Today's reflection
      </h1>
      {r ? (
        <p className="mt-4 text-base sm:text-lg" style={{ color: COLOR.inkMuted }}>
          {r.headline}
        </p>
      ) : null}

      <div className="mt-10 grid grid-cols-3 gap-3 max-w-[520px] mx-auto">
        <Stat label="Reviewed" value={`${props.total}`} />
        <Stat label="Retention" value={`${props.retention}%`} />
        <Stat label="Mastered" value={`${r?.mastered.length ?? 0}`} />
      </div>

      {r && (r.improved.length || r.struggled.length) ? (
        <div className="mt-10 grid gap-4 sm:grid-cols-2 text-left">
          {r.improved.length ? (
            <ReflectionBlock title="Improved" emoji="📈" items={r.improved} tone="ink" />
          ) : null}
          {r.struggled.length ? (
            <ReflectionBlock title="Needs care" emoji="⚠️" items={r.struggled} tone="muted" />
          ) : null}
        </div>
      ) : null}

      {r?.recommendNext ? (
        <p className="mt-8 text-sm" style={{ color: COLOR.inkMuted }}>
          Tomorrow, revisit <span style={{ color: COLOR.ink }} className="font-semibold">{r.recommendNext}</span>.
        </p>
      ) : null}

      <motion.button
        type="button"
        onClick={props.onContinue}
        whileHover={{ y: -3 }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: "spring", stiffness: 360, damping: 24 }}
        className="mt-8 inline-flex items-center gap-2 h-12 px-6 rounded-full text-sm font-semibold"
        style={{
          background: COLOR.navy,
          color: "#F7F4EE",
          boxShadow: "0 20px 40px -20px rgba(15,23,42,0.6)",
        }}
      >
        <Wand2 className="size-4" /> Continue learning
      </motion.button>
    </motion.div>
  );
}

function ReflectionBlock({
  title, emoji, items, tone,
}: { title: string; emoji: string; items: string[]; tone: "ink" | "muted" }) {
  return (
    <div
      className="p-5 rounded-2xl"
      style={{ background: "#FFFFFF", boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.06)" }}
    >
      <div className="flex items-center gap-2 mb-2">
        <span aria-hidden>{emoji}</span>
        <div className="text-[11px] font-semibold tracking-[0.18em]" style={{ color: COLOR.inkMuted }}>
          {title.toUpperCase()}
        </div>
      </div>
      <ul className="space-y-1.5">
        {items.map((it) => (
          <li key={it} className="text-sm" style={{ color: tone === "ink" ? COLOR.ink : COLOR.inkMuted }}>
            {it}
          </li>
        ))}
      </ul>
    </div>
  );
}

// SessionComplete kept for reference; SessionReflection is the active surface.
export const _unused = SessionComplete;

