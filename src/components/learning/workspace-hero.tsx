/**
 * WorkspaceHero — the universal Phase 2 hero pattern.
 *
 * Every workspace (Reader, Quiz, Flashcards, Exam, Classroom, PYQs)
 * opens with the same structure so students never re-learn a layout:
 *
 *   Title
 *   Context line
 *   Primary recommendation (with "why" + ETA)
 *   Primary CTA · Secondary CTA
 *
 * Recommendation defaults to the Learning Graph's top pick, so any
 * screen that drops this in gets Raman guidance for free. Callers can
 * override via `recommendation` to pin their own headline (e.g. "Resume
 * this chapter").
 */
import { ArrowRight, Clock, Sparkles } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { recommend, type LearningSurface } from "@/lib/learning-graph";
import { useLearningGraph } from "@/lib/learning-graph/use-learning-graph";
import { cn } from "@/lib/utils";

const EST_MIN: Record<LearningSurface, number> = {
  reader: 8, flashcards: 5, quiz: 10, pyq: 7, mock: 25, revision: 6,
  mission: 12, "test-studio": 8, chapter: 10,
};

export interface WorkspaceRecommendation {
  headline: string;
  reason?: string;
  estMinutes?: number;
}

interface Props {
  title: string;
  context?: ReactNode;
  recommendation?: WorkspaceRecommendation;
  fallbackSurface?: LearningSurface;
  primaryLabel?: string;
  onPrimary?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  aside?: ReactNode;
  className?: string;
}

export function WorkspaceHero({
  title,
  context,
  recommendation,
  fallbackSurface,
  primaryLabel = "Start now",
  onPrimary,
  secondaryLabel,
  onSecondary,
  aside,
  className,
}: Props) {
  const snap = useLearningGraph();
  const rec = useMemo<WorkspaceRecommendation | null>(() => {
    if (recommendation) return recommendation;
    const top = recommend(1)[0];
    if (!top) return null;
    return {
      headline: humanize(top.conceptId),
      reason: top.reason,
      estMinutes: EST_MIN[top.surface],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recommendation, snap.updatedAt, fallbackSurface]);

  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-2xl border bg-card p-5 sm:p-6 animate-fade-in",
        className,
      )}
      aria-label={`${title} — workspace hero`}
    >
      <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            {title}
          </h1>
          {context && (
            <p className="mt-1 text-sm text-muted-foreground">{context}</p>
          )}

          {rec && (
            <div className="mt-4 rounded-xl border bg-muted/40 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-primary">
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                Recommended next step
              </div>
              <div className="mt-1.5 text-sm font-medium text-foreground">
                {rec.headline}
              </div>
              {rec.reason && (
                <p className="mt-1 text-xs text-muted-foreground">{rec.reason}</p>
              )}
              {typeof rec.estMinutes === "number" && (
                <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3" aria-hidden />
                  About {rec.estMinutes} min
                </p>
              )}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {onPrimary && (
              <button
                type="button"
                onClick={onPrimary}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-transform hover:scale-[1.02] focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {primaryLabel}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </button>
            )}
            {onSecondary && secondaryLabel && (
              <button
                type="button"
                onClick={onSecondary}
                className="inline-flex items-center gap-2 rounded-full border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {secondaryLabel}
              </button>
            )}
          </div>
        </div>

        {aside && <div className="md:w-64 md:shrink-0">{aside}</div>}
      </div>
    </section>
  );
}

function humanize(k: string) {
  return k.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
