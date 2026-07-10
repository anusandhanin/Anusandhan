import { Sparkles, ChevronRight } from "lucide-react";
import type { MockDashboardMetrics, MockRecommendation } from "../dashboard/metrics";

/** AI Recommended shelf — delegates action routing to the parent. */
export function RecommendedShelf({
  metrics, onAction,
}: {
  metrics: MockDashboardMetrics;
  onAction: (rec: MockRecommendation) => void;
}) {
  const recs = metrics.recommendations;
  if (!recs.length) return null;

  return (
    <section aria-label="AI recommended" className="space-y-2">
      <header className="px-1 flex items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest">
          <Sparkles className="size-3" /> AI
        </span>
        <div>
          <h2 className="font-heading font-semibold text-base">Recommended for you</h2>
          <p className="text-[11px] text-muted-foreground">
            Personalised from your progress, weak areas, and pace.
          </p>
        </div>
      </header>
      <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-1 px-1">
        {recs.map((rec) => (
          <button
            key={rec.id}
            onClick={() => onAction(rec)}
            className={`snap-start text-left w-[280px] shrink-0 rounded-2xl border p-4 flex flex-col gap-2 transition-colors ${
              rec.emphasis
                ? "border-indigo-400 bg-indigo-50 dark:bg-indigo-950/30"
                : "border-border bg-card hover:border-indigo-300 dark:hover:border-indigo-700"
            }`}
          >
            <h3 className="font-semibold text-sm">{rec.title}</h3>
            <p className="text-xs text-muted-foreground line-clamp-3">{rec.reason}</p>
            <span className="mt-auto inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              {rec.actionLabel} <ChevronRight className="size-3" />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
