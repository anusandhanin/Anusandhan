import { ArrowRight } from "lucide-react";
import type { MockInsight, RecommendedAction } from "./insight-engine";

export type NextActionsProps = {
  insight: MockInsight;
  onAction?: (action: RecommendedAction) => void;
};

export function NextActions({ insight, onAction }: NextActionsProps) {
  if (insight.actions.length === 0) return null;
  return (
    <section aria-labelledby="next-actions-heading" className="rounded-3xl border border-border bg-card p-5">
      <h3 id="next-actions-heading" className="font-heading text-sm font-semibold tracking-tight mb-3">
        Recommended next steps
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {insight.actions.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => onAction?.(a)}
            className="text-left rounded-2xl border border-border/60 bg-background/40 p-4 hover:bg-muted transition group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-semibold text-sm truncate">{a.title}</div>
                <div className="text-xs text-muted-foreground mt-1">{a.description}</div>
              </div>
              <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground transition shrink-0" aria-hidden />
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
