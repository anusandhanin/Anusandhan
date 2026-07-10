import { Sparkles, Play, Wand2, BookOpen, TrendingUp, Timer, Target } from "lucide-react";
import type { MockDashboardMetrics, MockRecommendation } from "./metrics";

const ICON: Record<MockRecommendation["kind"], any> = {
  continue: Play,
  weak_subject: Target,
  revision: BookOpen,
  full_length: Sparkles,
  speed: Timer,
  accuracy: TrendingUp,
  first_mock: Wand2,
};

type Props = {
  metrics: MockDashboardMetrics;
  onAction: (rec: MockRecommendation) => void;
};

export function RecommendationsRail({ metrics, onAction }: Props) {
  const recs = metrics.recommendations;
  if (!recs.length) return null;

  return (
    <section aria-label="Personalized recommendations" className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-heading text-sm font-semibold tracking-tight flex items-center gap-2">
          <Sparkles className="size-4 text-indigo-500" aria-hidden />
          Recommended for you
        </h3>
        <span className="text-[11px] text-muted-foreground">Based on your recent mocks</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {recs.map((r) => {
          const Icon = ICON[r.kind];
          return (
            <button
              key={r.id}
              onClick={() => onAction(r)}
              className={`text-left p-5 rounded-2xl border motion-safe:transition-all group focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                r.emphasis
                  ? "border-indigo-300/60 dark:border-indigo-800/60 bg-gradient-to-br from-indigo-50 via-card to-card dark:from-indigo-950/40"
                  : "border-border bg-card hover:border-indigo-200 dark:hover:border-indigo-900"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="size-9 grid place-items-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 shrink-0">
                  <Icon className="size-4" aria-hidden />
                </div>
                <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-300 opacity-0 group-hover:opacity-100 motion-safe:transition-opacity">
                  {r.actionLabel} →
                </span>
              </div>
              <div className="mt-3 font-heading font-semibold text-sm leading-snug">{r.title}</div>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{r.reason}</p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
