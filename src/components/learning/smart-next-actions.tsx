/**
 * SmartNextActions — cross-feature next-action strip. Reads the graph's
 * unified recommendations and renders them as tappable cards with a
 * short "why" line from Raman. Drop into SessionComplete, Concept Pages,
 * Dashboard, or any surface that wants to end with a coherent journey
 * instead of a dead end.
 */
import { useMemo } from "react";
import { ArrowRight, BookOpen, Layers, HelpCircle, FileQuestion, Trophy, RefreshCw, Sparkles } from "lucide-react";
import { recommend, type GraphRecommendation, type LearningSurface } from "@/lib/learning-graph";
import { useLearningGraph } from "@/lib/learning-graph/use-learning-graph";
import { cn } from "@/lib/utils";

const ICONS: Record<LearningSurface, React.ComponentType<{ className?: string }>> = {
  reader: BookOpen,
  flashcards: Layers,
  quiz: HelpCircle,
  pyq: FileQuestion,
  mock: Trophy,
  revision: RefreshCw,
  mission: Sparkles,
  "test-studio": HelpCircle,
  chapter: BookOpen,
};

const VERB: Record<LearningSurface, string> = {
  reader: "Read one section",
  flashcards: "Review 5 flashcards",
  quiz: "Take a short quiz",
  pyq: "Solve 2 PYQs",
  mock: "Try a mock set",
  revision: "Revisit this concept",
  mission: "Complete today's mission",
  "test-studio": "Build a quick test",
  chapter: "Continue this chapter",
};

interface Props {
  limit?: number;
  className?: string;
  heading?: string;
  onTake?: (rec: GraphRecommendation) => void;
}

export function SmartNextActions({ limit = 3, className, heading = "Ways to strengthen your understanding", onTake }: Props) {
  const snap = useLearningGraph();
  const recs = useMemo(() => recommend(limit), [snap.updatedAt, limit]);
  if (recs.length === 0) return null;

  return (
    <section className={cn("rounded-2xl border bg-card p-4", className)} aria-label={heading}>
      <div className="flex items-center gap-2 text-sm font-medium">
        <Sparkles className="h-4 w-4 text-primary" aria-hidden />
        {heading}
      </div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-3">
        {recs.map((r) => {
          const Icon = ICONS[r.surface] ?? Sparkles;
          return (
            <li key={`${r.conceptId}:${r.surface}`}>
              <button
                type="button"
                onClick={() => onTake?.(r)}
                className="group w-full rounded-xl border bg-background p-3 text-left transition-colors hover:border-primary hover:bg-primary/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <Icon className="h-3.5 w-3.5 text-primary" aria-hidden />
                  {VERB[r.surface]}
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">{r.reason}</p>
                <div className="mt-2 flex items-center gap-1 text-[11px] font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
                  Start <ArrowRight className="h-3 w-3" aria-hidden />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
