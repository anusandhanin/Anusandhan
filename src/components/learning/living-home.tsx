/**
 * Living Home layer — additive top strip for the dashboard powered
 * entirely by the existing Learning Graph. No new intelligence, no new
 * state, no schema changes. Just makes the graph visible.
 *
 * Pieces
 *  - RamanBriefing — 3-sentence welcome-back briefing.
 *  - LivingHomeHero — one primary recommendation as a big CTA.
 *  - TodaysJourney — checklist of graph-recommended activities.
 *  - LivingHome — composes all three.
 */
import { useMemo } from "react";
import { ArrowRight, Sparkles, Clock, CheckCircle2, Circle, BookOpen, Layers, HelpCircle, FileQuestion, Trophy, RefreshCw } from "lucide-react";
import { recommend, type GraphRecommendation, type LearningSurface } from "@/lib/learning-graph";
import { useLearningGraph } from "@/lib/learning-graph/use-learning-graph";
import { ConceptStrengthBadge } from "./concept-strength-badge";
import { cn } from "@/lib/utils";

const ICON: Record<LearningSurface, React.ComponentType<{ className?: string }>> = {
  reader: BookOpen, flashcards: Layers, quiz: HelpCircle, pyq: FileQuestion,
  mock: Trophy, revision: RefreshCw, mission: Sparkles,
  "test-studio": HelpCircle, chapter: BookOpen,
};

const VERB: Record<LearningSurface, string> = {
  reader: "Continue reading",
  flashcards: "Review flashcards",
  quiz: "Take a short quiz",
  pyq: "Solve PYQs",
  mock: "Attempt a mock",
  revision: "Revisit weak concepts",
  mission: "Complete today's mission",
  "test-studio": "Build a quick test",
  chapter: "Continue this chapter",
};

const EST_MIN: Record<LearningSurface, number> = {
  reader: 8, flashcards: 5, quiz: 10, pyq: 7, mock: 25, revision: 6,
  mission: 12, "test-studio": 8, chapter: 10,
};

function humanize(k: string) {
  return k.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/* -------------------------------------------------------------------- */
/* Raman briefing                                                       */
/* -------------------------------------------------------------------- */

export function RamanBriefing({ userName, className }: { userName?: string; className?: string }) {
  const snap = useLearningGraph();
  const lines = useMemo(() => {
    const parts: string[] = [];
    parts.push(userName ? `Welcome back, ${userName}.` : "Welcome back.");
    const strong = snap.strongConcepts[0];
    if (strong) parts.push(`Yesterday you strengthened ${humanize(strong.conceptId)}.`);
    const weakN = snap.weakConcepts.length;
    if (weakN > 0) parts.push(`${weakN} concept${weakN === 1 ? " is" : "s are"} due for review.`);
    else parts.push("Nothing urgent — a short session will keep momentum.");
    return parts.slice(0, 3);
  }, [snap.updatedAt, userName]);

  return (
    <div
      className={cn("rounded-2xl border bg-gradient-to-br from-primary/5 to-background p-4", className)}
      role="status"
    >
      <div className="flex items-center gap-2 text-xs font-medium text-primary">
        <Sparkles className="h-3.5 w-3.5" aria-hidden /> Raman briefing
      </div>
      <p className="mt-1.5 text-sm leading-relaxed text-foreground">
        {lines.join(" ")}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------- */
/* Hero — one primary recommendation                                    */
/* -------------------------------------------------------------------- */

interface HeroProps {
  className?: string;
  onTake?: (rec: GraphRecommendation) => void;
}

export function LivingHomeHero({ className, onTake }: HeroProps) {
  const snap = useLearningGraph();
  const rec = useMemo<GraphRecommendation | null>(() => recommend(1)[0] ?? null, [snap.updatedAt]);

  if (!rec) {
    return (
      <div className={cn("rounded-2xl border bg-card p-6", className)}>
        <div className="text-sm font-medium text-foreground">Start a learning session</div>
        <p className="mt-1 text-xs text-muted-foreground">
          Pick any chapter and Raman will build your journey from there.
        </p>
      </div>
    );
  }

  const Icon = ICON[rec.surface] ?? Sparkles;
  return (
    <section
      className={cn("relative overflow-hidden rounded-2xl border bg-card p-6 shadow-sm", className)}
      aria-label="Primary recommendation"
    >
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden /> Recommended for you now
      </div>
      <h2 className="mt-2 text-xl font-semibold text-foreground sm:text-2xl">
        {VERB[rec.surface]} · {humanize(rec.conceptId)}
      </h2>
      <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{rec.reason}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onTake?.(rec)}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-transform hover:scale-[1.02] focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Icon className="h-4 w-4" aria-hidden /> Start now
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="h-3 w-3" aria-hidden /> About {EST_MIN[rec.surface]} min
        </span>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------- */
/* Today's Journey — checklist from top recommendations                 */
/* -------------------------------------------------------------------- */

interface JourneyProps {
  className?: string;
  limit?: number;
  onTake?: (rec: GraphRecommendation) => void;
}

export function TodaysJourney({ className, limit = 5, onTake }: JourneyProps) {
  const snap = useLearningGraph();
  const recs = useMemo(() => recommend(limit), [snap.updatedAt, limit]);
  if (recs.length === 0) return null;

  const totalMin = recs.reduce((n, r) => n + (EST_MIN[r.surface] ?? 5), 0);

  return (
    <section
      className={cn("rounded-2xl border bg-card p-4", className)}
      aria-label="Today's learning journey"
    >
      <header className="flex items-center justify-between gap-3">
        <div className="text-sm font-medium">Today's journey</div>
        <div className="text-[11px] text-muted-foreground">
          Total <span className="font-medium text-foreground">{totalMin} min</span>
        </div>
      </header>
      <ol className="mt-3 space-y-1.5">
        {recs.map((r, idx) => {
          const Icon = ICON[r.surface] ?? Sparkles;
          const done = idx === 0 && false; // reserved: hook up snapshot progress later
          return (
            <li key={`${r.conceptId}:${r.surface}:${idx}`}>
              <button
                type="button"
                onClick={() => onTake?.(r)}
                className="group flex w-full items-center gap-3 rounded-xl border bg-background px-3 py-2.5 text-left transition-colors hover:border-primary hover:bg-primary/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {done
                  ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden />
                  : <Circle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
                <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-foreground">
                    {VERB[r.surface]} · {humanize(r.conceptId)}
                  </div>
                  <div className="truncate text-[11px] text-muted-foreground">{r.reason}</div>
                </div>
                <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                  {EST_MIN[r.surface] ?? 5}m
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/* -------------------------------------------------------------------- */
/* Concept highlights                                                   */
/* -------------------------------------------------------------------- */

export function ConceptHighlights({ className }: { className?: string }) {
  const snap = useLearningGraph();
  const improving = snap.strongConcepts.slice(0, 3);
  const atRisk = snap.weakConcepts.slice(0, 3);
  if (improving.length === 0 && atRisk.length === 0) return null;

  return (
    <section className={cn("grid gap-3 sm:grid-cols-2", className)} aria-label="Concept highlights">
      <div className="rounded-2xl border bg-card p-4">
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Improving</div>
        <ul className="mt-2 space-y-1.5">
          {improving.length === 0 && <li className="text-xs text-muted-foreground">No signals yet.</li>}
          {improving.map((n) => (
            <li key={n.conceptId} className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate">{humanize(n.conceptId)}</span>
              <ConceptStrengthBadge strength={n.strength} />
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-2xl border bg-card p-4">
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Needs attention</div>
        <ul className="mt-2 space-y-1.5">
          {atRisk.length === 0 && <li className="text-xs text-muted-foreground">Nothing at risk right now.</li>}
          {atRisk.map((n) => (
            <li key={n.conceptId} className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate">{humanize(n.conceptId)}</span>
              <ConceptStrengthBadge strength={n.strength} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------- */
/* Composed Living Home strip                                           */
/* -------------------------------------------------------------------- */

export function LivingHome({
  userName,
  onTake,
  className,
}: {
  userName?: string;
  onTake?: (rec: GraphRecommendation) => void;
  className?: string;
}) {
  return (
    <div className={cn("space-y-4", className)}>
      <RamanBriefing userName={userName} />
      <LivingHomeHero onTake={onTake} />
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <TodaysJourney onTake={onTake} />
        <ConceptHighlights />
      </div>
    </div>
  );
}
