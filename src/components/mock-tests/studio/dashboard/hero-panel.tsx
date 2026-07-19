import { Sparkles, Plus, BookOpen, Play, Wand2, BarChart3, SlidersHorizontal } from "lucide-react";
import type { MockDashboardMetrics } from "./metrics";
import { COPY } from "@/lib/microcopy";
import { MOTION } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

type Props = {
  examName?: string | null;
  metrics: MockDashboardMetrics;
  onCreate: () => void;
  onAdvanced?: () => void;
  onPyq: () => void;
  onLibrary: () => void;
  onContinue: () => void;
  onAnalytics?: () => void;
};

export function HeroPanel({ examName, metrics, onCreate, onAdvanced, onPyq, onLibrary, onContinue, onAnalytics }: Props) {
  const hasContinue = !!metrics.continueAttempt;
  const headline = examName
    ? `Your ${examName} simulation center`
    : "Train quietly. Perform loudly.";
  const sub = examName
    ? `Exam-grade papers tuned to your ${examName} pattern — calibrated to your strengths and gaps.`
    : "Generate exam-grade papers, run them with a real palette and timer, and let Raman review after.";

  return (
    <section className={cn(
      "relative overflow-hidden rounded-3xl border border-slate-800/60 bg-slate-950 text-slate-100 p-6 sm:p-8 transition-colors",
      MOTION.base,
    )}>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/70 to-transparent" />
      <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-indigo-500/10 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -right-24 -bottom-32 size-96 rounded-full bg-fuchsia-500/10 blur-3xl" />

      <div className="relative flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl min-w-0">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
            <Sparkles className="size-3.5 text-indigo-300" aria-hidden />
            {COPY.terms.studio}
          </div>
          <h1 className="font-heading text-3xl md:text-4xl font-semibold tracking-tight mt-3 text-balance">
            {headline}
          </h1>
          <p className="text-slate-400 mt-2 text-sm md:text-base max-w-xl">{sub}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {hasContinue && (
            <button
              onClick={onContinue}
              aria-label={`Continue ${COPY.terms.mock.toLowerCase()}`}
              className={cn(
                "inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-white px-5 py-3 rounded-xl font-semibold shadow-lg shadow-emerald-500/20 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300",
                MOTION.fast,
              )}
            >
              <Play className="size-4" aria-hidden /> Continue {COPY.terms.mock.toLowerCase()}
            </button>
          )}
          <button
            onClick={onCreate}
            aria-label={`Generate ${COPY.terms.mock.toLowerCase()}`}
            className={cn(
              "inline-flex items-center gap-2 bg-indigo-500 hover:bg-indigo-400 text-white px-5 py-3 rounded-xl font-semibold shadow-lg shadow-indigo-500/20 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300",
              MOTION.fast,
            )}
          >
            <Wand2 className="size-4" aria-hidden /> Generate {COPY.terms.mock.toLowerCase()}
          </button>
          <button
            onClick={onPyq}
            aria-label={`New ${COPY.terms.pyq} paper`}
            className={cn(
              "inline-flex items-center gap-2 bg-white/95 hover:bg-white text-slate-900 px-5 py-3 rounded-xl font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300",
              MOTION.fast,
            )}
          >
            <Plus className="size-4 text-indigo-600" aria-hidden /> PYQ paper
          </button>
          <button
            onClick={onLibrary}
            aria-label={`Open ${COPY.terms.library}`}
            className={cn(
              "inline-flex items-center gap-2 bg-slate-800/70 hover:bg-slate-800 text-slate-100 border border-slate-700 px-5 py-3 rounded-xl font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300",
              MOTION.fast,
            )}
          >
            <BookOpen className="size-4" aria-hidden /> {COPY.terms.library}
          </button>
          {onAnalytics && (
            <button
              onClick={onAnalytics}
              aria-label={COPY.terms.analytics}
              className={cn(
                "inline-flex items-center gap-2 bg-slate-800/70 hover:bg-slate-800 text-slate-100 border border-slate-700 px-5 py-3 rounded-xl font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300",
                MOTION.fast,
              )}
            >
              <BarChart3 className="size-4" aria-hidden /> {COPY.terms.analytics}
            </button>
          )}
          {onAdvanced && (
            <button
              onClick={onAdvanced}
              aria-label="Advanced generator"
              className={cn(
                "inline-flex items-center gap-2 bg-transparent hover:bg-slate-800/60 text-slate-300 border border-slate-700 px-5 py-3 rounded-xl font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300",
                MOTION.fast,
              )}
            >
              <SlidersHorizontal className="size-4" aria-hidden /> Advanced generator
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

