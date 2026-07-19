// Next Best Action — the single dominant recommendation from Raman's Intelligence Engine.
// Elegant, subtle, with a "Why?" popover that explains the decision using verified data.
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Sparkles, ArrowRight, Info, RefreshCw, Target, BookOpen,
  Layers, RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useNextBestAction, useRecomputePriorities, type NextBestAction as NBA,
} from "@/lib/raman-brain";
import { useAuth } from "@/lib/auth";
import { AppCard } from "@/components/app/ui";

// Module-level guard: auto-recompute at most ONCE per user per session.
// Prevents the empty-state effect from re-firing across component remounts
// (mobile + desktop trees, StrictMode double-invoke, route re-entries) and
// keeps this from turning into a runaway invalidation loop against
// ["raman-next-best-action", userId].
const autoRecomputedFor = new Set<string>();

const actionIcon: Record<Extract<NBA, { ok: true }>["action"], typeof Target> = {
  practice_mistakes: RotateCcw,
  study_notes: BookOpen,
  review_flashcards: Layers,
  retry_quiz: Target,
  advance: Sparkles,
};

const confidenceLabel = (c: number) =>
  c >= 0.85 ? "High confidence" : c >= 0.55 ? "Medium confidence" : "Low confidence";

export function NextBestAction() {
  const { user } = useAuth();
  const { data, isLoading } = useNextBestAction();
  const recompute = useRecomputePriorities();
  const [showWhy, setShowWhy] = useState(false);
  const triedRef = useRef(false);

  // Auto-heal empty state ONCE per user per session. `useRecomputePriorities`
  // already invalidates the NBA key on success, so no manual refetch here.
  useEffect(() => {
    const uid = user?.id;
    if (!uid || triedRef.current) return;
    if (!data || data.ok || data.reason !== "no_scores") return;
    if (autoRecomputedFor.has(uid)) { triedRef.current = true; return; }
    if (recompute.isPending) return;
    autoRecomputedFor.add(uid);
    triedRef.current = true;
    recompute.mutate();
  }, [user?.id, data, recompute]);

  if (isLoading || !data) return null;
  if (!data.ok) return null; // Daily Briefing already handles the empty case.

  const Icon = actionIcon[data.action];
  const factors = data.factors;
  const mastery = Math.round((Number(factors.mastery) || 0) * 100);

  return (
    <AppCard as="section" padding="md" aria-labelledby="nba-heading" className="relative">
      <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground font-medium">
        <Sparkles className="size-3.5 text-brand" aria-hidden />
        Raman's next best action
        <span className="ml-auto text-[10px] font-normal normal-case text-muted-foreground/80">
          {confidenceLabel(data.confidence)}
        </span>
      </div>

      <div className="mt-3 flex items-start gap-3">
        <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
          <Icon className="size-4" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id="nba-heading" className="font-heading text-lg sm:text-xl font-semibold text-foreground">
            {data.label}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.concept.subject}
            {data.concept.chapter ? ` · ${data.concept.chapter}` : ""} · Mastery {mastery}%
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 pt-3 border-t border-border/50">
        <button
          type="button"
          onClick={() => setShowWhy((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md px-1.5 py-1"
          aria-expanded={showWhy}
        >
          <Info className="size-3.5" aria-hidden />
          Why?
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => recompute.mutate(undefined, { onSuccess: () => refetch() })}
            disabled={recompute.isPending}
            className="inline-flex items-center gap-1.5 rounded-full h-9 px-3 text-xs text-muted-foreground hover:bg-muted disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Recompute priorities"
          >
            <RefreshCw className={cn("size-3.5", recompute.isPending && "animate-spin")} aria-hidden />
          </button>
          <Link
            to={data.to}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand text-brand-foreground h-9 px-4 text-sm font-medium hover:opacity-95"
          >
            Start
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>

      {showWhy && (
        <div
          className="mt-3 rounded-xl bg-muted/50 p-3 text-sm text-foreground animate-in fade-in-0 slide-in-from-top-1 duration-200 motion-reduce:animate-none"
          role="region"
          aria-label="Reasoning"
        >
          <p>{data.why}</p>
          <ul className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-muted-foreground">
            <li className="rounded-md bg-background/60 px-2 py-1.5">
              <span className="block text-[10px] uppercase tracking-wide">Mastery gap</span>
              <span className="text-foreground">{Math.round(factors.mastery_gap * 100)}%</span>
            </li>
            <li className="rounded-md bg-background/60 px-2 py-1.5">
              <span className="block text-[10px] uppercase tracking-wide">Revision decay</span>
              <span className="text-foreground">{Math.round(factors.decay * 100)}%</span>
            </li>
            <li className="rounded-md bg-background/60 px-2 py-1.5">
              <span className="block text-[10px] uppercase tracking-wide">Mistakes</span>
              <span className="text-foreground">{factors.mistakes}</span>
            </li>
            <li className="rounded-md bg-background/60 px-2 py-1.5">
              <span className="block text-[10px] uppercase tracking-wide">Exam weight</span>
              <span className="text-foreground">{factors.exam_weight}/5</span>
            </li>
          </ul>
        </div>
      )}
    </AppCard>
  );
}
