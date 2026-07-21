/**
 * First-Run — lightweight Product Tour.
 *
 * A tiny coach-mark carousel. Steps are declarative; state (current step,
 * dismissed) lives in localStorage so it survives reloads without any
 * schema changes. Fully keyboard-navigable, reduced-motion aware via the
 * shared motion primitives.
 *
 * Usage:
 *   <ProductTour /> — reads state and shows itself. Auto-hides once
 *   completed or dismissed. `openProductTour()` reopens on demand
 *   (used by Settings > Onboarding).
 */

import { AnimatePresence, motion } from "framer-motion";
import { X, ArrowRight, ArrowLeft, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";

import { useReducedMotion } from "@/lib/motion";

type Step = {
  title: string;
  description: string;
  to: string;
  ctaLabel: string;
};

const TOUR_STEPS: readonly Step[] = [
  { title: "Classroom",  description: "Structured courses paced to your exam.",           to: "/classroom",     ctaLabel: "Open Classroom" },
  { title: "Notes",      description: "AI-generated study notes that stay yours.",         to: "/notes",         ctaLabel: "Open Notes" },
  { title: "Notebook",   description: "Your knowledge, organised by subject and concept.", to: "/notes/notebook", ctaLabel: "Open Notebook" },
  { title: "Ask Raman",  description: "Your personal tutor — grounded and honest.",        to: "/ask-raman",     ctaLabel: "Meet Raman" },
  { title: "Exam Hub",   description: "Everything you need for your primary exam.",        to: "/exam-hub",      ctaLabel: "Open Exam Hub" },
] as const;

const LS_KEY = "anusandhan.first-run.tour.v1";

type TourState = { step: number; dismissed: boolean; completed: boolean };

const DEFAULT: TourState = { step: 0, dismissed: false, completed: false };

function readState(): TourState {
  if (typeof window === "undefined") return DEFAULT;
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (!raw) return DEFAULT;
    return { ...DEFAULT, ...(JSON.parse(raw) as Partial<TourState>) };
  } catch {
    return DEFAULT;
  }
}

function writeState(next: TourState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("anusandhan:tour", { detail: next }));
  } catch {
    /* ignore */
  }
}

/** Reopen the tour from anywhere (e.g. Settings). */
export function openProductTour() {
  writeState({ step: 0, dismissed: false, completed: false });
}

export function ProductTour() {
  const reduced = useReducedMotion();
  const [state, setState] = useState<TourState>(DEFAULT);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setState(readState());
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<TourState>).detail;
      if (detail) setState(detail);
    };
    window.addEventListener("anusandhan:tour", handler as EventListener);
    return () => window.removeEventListener("anusandhan:tour", handler as EventListener);
  }, []);

  const update = useCallback((patch: Partial<TourState>) => {
    setState((s) => {
      const next = { ...s, ...patch };
      writeState(next);
      return next;
    });
  }, []);

  const visible = mounted && !state.dismissed && !state.completed;
  if (!visible) return null;

  const step = TOUR_STEPS[Math.min(state.step, TOUR_STEPS.length - 1)];
  const isLast = state.step >= TOUR_STEPS.length - 1;

  return (
    <AnimatePresence>
      <motion.aside
        role="dialog"
        aria-label={`Product tour — ${step.title}`}
        aria-modal="false"
        initial={reduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
        className="fixed bottom-4 right-4 z-50 w-[min(92vw,340px)] rounded-2xl border border-border bg-card shadow-[var(--shadow-card-hover)] p-4"
      >
        <div className="flex items-center gap-2">
          <span aria-hidden className="size-8 rounded-xl bg-brand/10 grid place-items-center text-brand">
            <Sparkles className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
              Tour · {state.step + 1} / {TOUR_STEPS.length}
            </div>
            <div className="text-sm font-heading font-bold truncate">{step.title}</div>
          </div>
          <button
            type="button"
            aria-label="Dismiss tour"
            onClick={() => update({ dismissed: true })}
            className="size-8 grid place-items-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground leading-relaxed">{step.description}</p>

        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => update({ step: Math.max(0, state.step - 1) })}
            disabled={state.step === 0}
            className="inline-flex items-center gap-1 h-9 px-3 rounded-full text-xs font-semibold text-muted-foreground disabled:opacity-40 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-3" aria-hidden /> Back
          </button>

          <div className="flex items-center gap-2">
            <Link
              to={step.to}
              className="inline-flex items-center gap-1 h-9 px-3 rounded-full text-xs font-semibold bg-muted hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {step.ctaLabel}
            </Link>
            <button
              type="button"
              onClick={() =>
                isLast
                  ? update({ completed: true })
                  : update({ step: state.step + 1 })
              }
              className="inline-flex items-center gap-1 h-9 px-3 rounded-full text-xs font-semibold bg-brand text-brand-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {isLast ? "Finish" : "Next"} <ArrowRight className="size-3" aria-hidden />
            </button>
          </div>
        </div>
      </motion.aside>
    </AnimatePresence>
  );
}
