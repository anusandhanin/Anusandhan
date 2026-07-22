/**
 * ClassroomShowcase — animated, auto-rotating capability showcase.
 *
 * Modern Apple-style product page feel: fades + subtle scale/slide,
 * progress indicators, hover-pause, manual switching, remembers slide
 * across sessions. UI-only. No backend logic.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  Brain,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Layers,
  MessageCircleQuestion,
  Network,
  NotebookPen,
  Sparkles,
  Target,
  type LucideIcon,
} from "lucide-react";

type Slide = {
  key: string;
  eyebrow: string;
  headline: string;
  sentence: string;
  cta: string;
  to: string;
  icon: LucideIcon;
  /** Tailwind gradient classes for the illustration side. */
  gradient: string;
  /** Accent (text + soft bg) — kept subtle. */
  accent: string;
};

const SLIDES: Slide[] = [
  {
    key: "reader",
    eyebrow: "Reader",
    headline: "Read beautifully",
    sentence: "A distraction-free reader tuned for long study sessions.",
    cta: "Open reader",
    to: "/classroom/features/pdf",
    icon: BookOpen,
    gradient: "from-amber-100 via-orange-50 to-rose-50",
    accent: "text-amber-700 bg-amber-100/70",
  },
  {
    key: "notes",
    eyebrow: "Notes",
    headline: "Generate smarter notes",
    sentence: "Turn any chapter into structured, revisable notes in seconds.",
    cta: "Open notes",
    to: "/notes",
    icon: NotebookPen,
    gradient: "from-emerald-100 via-teal-50 to-cyan-50",
    accent: "text-emerald-700 bg-emerald-100/70",
  },
  {
    key: "flashcards",
    eyebrow: "Flashcards",
    headline: "Master with flashcards",
    sentence: "Adaptive review that keeps every concept fresh in memory.",
    cta: "Review cards",
    to: "/classroom/features/flashcards",
    icon: Layers,
    gradient: "from-sky-100 via-blue-50 to-indigo-50",
    accent: "text-sky-700 bg-sky-100/70",
  },
  {
    key: "quiz",
    eyebrow: "Quiz",
    headline: "Practice with AI",
    sentence: "Instant quizzes built from what you just studied.",
    cta: "Start a quiz",
    to: "/classroom/features/quiz",
    icon: Target,
    gradient: "from-rose-100 via-pink-50 to-fuchsia-50",
    accent: "text-rose-700 bg-rose-100/70",
  },
  {
    key: "mindmaps",
    eyebrow: "Mind Maps",
    headline: "Visualize concepts",
    sentence: "See how ideas connect — one map, the whole chapter.",
    cta: "Open mind maps",
    to: "/classroom/features/mind-maps",
    icon: Network,
    gradient: "from-violet-100 via-purple-50 to-fuchsia-50",
    accent: "text-violet-700 bg-violet-100/70",
  },
  {
    key: "planner",
    eyebrow: "Study Planner",
    headline: "Plan your week",
    sentence: "A calm schedule that adapts as you study.",
    cta: "Open planner",
    to: "/raman/planner",
    icon: Calendar,
    gradient: "from-lime-100 via-emerald-50 to-teal-50",
    accent: "text-lime-800 bg-lime-100/70",
  },
  {
    key: "memory",
    eyebrow: "Learning Memory",
    headline: "Never forget what you learned",
    sentence: "Anusandhan remembers what you know, forgot and should review.",
    cta: "See progress",
    to: "/learning-hub",
    icon: Brain,
    gradient: "from-indigo-100 via-blue-50 to-sky-50",
    accent: "text-indigo-700 bg-indigo-100/70",
  },
  {
    key: "raman",
    eyebrow: "Ask Raman",
    headline: "Your always-on tutor",
    sentence: "Ask anything — Raman explains with context from your notes.",
    cta: "Ask Raman",
    to: "/ask-raman",
    icon: MessageCircleQuestion,
    gradient: "from-slate-100 via-zinc-50 to-neutral-50",
    accent: "text-slate-700 bg-slate-100/70",
  },
];

const STORAGE_KEY = "anusandhan:classroom-showcase:index";
const AUTO_MS = 6000;

export function ClassroomShowcase() {
  const [index, setIndex] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    const raw = Number(window.localStorage.getItem(STORAGE_KEY) ?? 0);
    return Number.isFinite(raw) && raw >= 0 && raw < SLIDES.length ? raw : 0;
  });
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(index));
    } catch {
      /* ignore */
    }
  }, [index]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    on();
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);

  const go = useCallback((next: number) => {
    setIndex(((next % SLIDES.length) + SLIDES.length) % SLIDES.length);
  }, []);
  const next = useCallback(() => go(index + 1), [go, index]);
  const prev = useCallback(() => go(index - 1), [go, index]);

  useEffect(() => {
    if (paused || reduced) return;
    timerRef.current = window.setTimeout(() => {
      setIndex((i) => (i + 1) % SLIDES.length);
    }, AUTO_MS);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [index, paused, reduced]);

  const slide = SLIDES[index];

  const onKey = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowRight") { e.preventDefault(); next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
    },
    [next, prev],
  );

  return (
    <section
      aria-label="Classroom showcase"
      aria-roledescription="carousel"
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onKeyDown={onKey}
      tabIndex={0}
    >
      <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-card shadow-[0_1px_0_rgba(0,0,0,0.02),0_20px_50px_-30px_rgba(0,0,0,0.15)]">
        <div className="grid gap-0 md:grid-cols-[1.1fr_0.9fr] min-h-[300px] sm:min-h-[340px]">
          {/* Text side */}
          <div className="relative p-6 sm:p-10 flex flex-col justify-between">
            <div>
              <div
                key={`eyebrow-${slide.key}`}
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] ${slide.accent} motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-500`}
              >
                <Sparkles className="size-3.5" aria-hidden />
                {slide.eyebrow}
              </div>
              <h2
                key={`headline-${slide.key}`}
                className="mt-4 text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight text-foreground leading-[1.1] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500"
              >
                {slide.headline}
              </h2>
              <p
                key={`body-${slide.key}`}
                className="mt-3 max-w-md text-[15px] leading-relaxed text-muted-foreground motion-safe:animate-in motion-safe:fade-in motion-safe:duration-700"
              >
                {slide.sentence}
              </p>
              <div key={`cta-${slide.key}`} className="mt-6 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-700">
                <Link
                  to={slide.to}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-foreground px-6 text-sm font-semibold text-background transition-transform hover:scale-[1.02] active:scale-[0.99]"
                >
                  {slide.cta}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </div>

            {/* Controls */}
            <div className="mt-8 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2" role="tablist" aria-label="Slides">
                {SLIDES.map((s, i) => {
                  const active = i === index;
                  return (
                    <button
                      key={s.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`Show ${s.eyebrow}`}
                      onClick={() => go(i)}
                      className="group relative h-1.5 overflow-hidden rounded-full bg-muted transition-all"
                      style={{ width: active ? 32 : 16 }}
                    >
                      <span
                        className="absolute inset-y-0 left-0 rounded-full bg-foreground/80"
                        style={{
                          width: active ? (paused || reduced ? "100%" : "0%") : "0%",
                          transition:
                            active && !paused && !reduced
                              ? `width ${AUTO_MS}ms linear`
                              : "width 200ms ease",
                        }}
                      />
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous slide"
                  onClick={prev}
                  className="grid size-9 place-items-center rounded-full border border-border/60 bg-card text-foreground/70 transition hover:bg-muted hover:text-foreground"
                >
                  <ChevronLeft className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={next}
                  className="grid size-9 place-items-center rounded-full border border-border/60 bg-card text-foreground/70 transition hover:bg-muted hover:text-foreground"
                >
                  <ChevronRight className="size-4" aria-hidden />
                </button>
              </div>
            </div>
          </div>

          {/* Illustration side */}
          <div className="relative overflow-hidden">
            <div
              key={`bg-${slide.key}`}
              className={`absolute inset-0 bg-gradient-to-br ${slide.gradient} motion-safe:animate-in motion-safe:fade-in motion-safe:duration-700`}
            />
            <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/40 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-10 h-72 w-72 rounded-full bg-white/30 blur-3xl" />
            <div className="relative flex h-full min-h-[240px] items-center justify-center p-8">
              <ShowcaseIllustration slide={slide} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ShowcaseIllustration({ slide }: { slide: Slide }) {
  const Icon = slide.icon;
  const orbits = useMemo(() => [0, 1, 2], []);
  return (
    <div
      key={`illus-${slide.key}`}
      className="relative grid place-items-center motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:fade-in motion-safe:duration-700"
    >
      {orbits.map((o) => (
        <div
          key={o}
          className="absolute rounded-full border border-white/60"
          style={{
            width: 140 + o * 60,
            height: 140 + o * 60,
            opacity: 0.5 - o * 0.15,
          }}
        />
      ))}
      <div className="relative grid size-28 sm:size-32 place-items-center rounded-3xl bg-white/85 text-foreground shadow-[0_20px_60px_-20px_rgba(0,0,0,0.25)] ring-1 ring-white/70 backdrop-blur">
        <Icon className="size-12 sm:size-14 text-foreground/80" aria-hidden />
      </div>
      {/* floating chips */}
      <FloatingChip className="absolute -left-6 -top-2" delay="0s">
        {slide.eyebrow}
      </FloatingChip>
      <FloatingChip className="absolute -right-4 top-6" delay="0.4s">
        Live
      </FloatingChip>
      <FloatingChip className="absolute -bottom-2 left-4" delay="0.8s">
        Personalized
      </FloatingChip>
    </div>
  );
}

function FloatingChip({
  children,
  className,
  delay,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest text-foreground/70 shadow-sm ring-1 ring-black/[0.03] motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-700 ${className ?? ""}`}
      style={{ animationDelay: delay }}
    >
      {children}
    </span>
  );
}
