import { BarChart3, TrendingUp } from "lucide-react";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";
import type { MockDashboardMetrics } from "./metrics";
import { TimelineItem, ThemedEmptyState } from "@/components/system";
import { MOTION } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

type Props = {
  metrics: MockDashboardMetrics;
  onReview: (a: MockAttempt) => void;
  onOpen: (t: MockTest) => void;
  onLibrary: () => void;
};

export function RecentAttemptsTimeline({ metrics, onReview, onOpen, onLibrary }: Props) {
  const { recentAttempts, recentTests } = metrics;

  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <div className="p-6 rounded-3xl bg-card border border-border">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-heading font-semibold">Recent scores</h3>
          <BarChart3 className="size-4 text-muted-foreground" aria-hidden />
        </div>
        {recentAttempts.length ? (
          <ol className="space-y-1">
            {recentAttempts.map((a, i) => {
              const t = metrics.recentTests.find((x) => x.id === a.testId);
              const prev = recentAttempts[i + 1];
              const delta = prev ? (a.accuracy || 0) - (prev.accuracy || 0) : 0;
              const tone = delta > 0 ? "success" : delta < 0 ? "danger" : "default";
              return (
                <TimelineItem
                  key={a.id}
                  isLast={i === recentAttempts.length - 1}
                  tone={tone}
                  title={
                    <button
                      onClick={() => onReview(a)}
                      className={cn(
                        "text-left hover:text-primary rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors",
                        MOTION.fast,
                      )}
                    >
                      {t?.title || "Test"}
                    </button>
                  }
                  timestamp={new Date(a.submittedAt || a.startedAt).toLocaleDateString()}
                  description={
                    <span className="inline-flex items-center gap-2 tabular-nums">
                      <span className="font-semibold text-foreground">
                        {a.score}/{a.maxScore}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1",
                          delta > 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : delta < 0
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-muted-foreground",
                        )}
                      >
                        {delta !== 0 && (
                          <TrendingUp
                            className={cn("size-3", delta < 0 && "rotate-180")}
                            aria-hidden
                          />
                        )}
                        {a.accuracy}%
                      </span>
                    </span>
                  }
                />
              );
            })}
          </ol>
        ) : (
          <ThemedEmptyState kind="mocks" />
        )}
      </div>

      <div className="p-6 rounded-3xl bg-card border border-border">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-heading font-semibold">Recent mock tests</h3>
          <button
            onClick={onLibrary}
            className={cn(
              "text-xs text-primary font-semibold hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded transition-colors",
              MOTION.fast,
            )}
          >
            View all
          </button>
        </div>
        {recentTests.length ? (
          <ul className="divide-y divide-border">
            {recentTests.map((t) => (
              <li key={t.id} className="py-3 flex items-center justify-between gap-3">
                <button
                  onClick={() => onOpen(t)}
                  className={cn(
                    "text-left min-w-0 flex-1 hover:text-primary transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded",
                    MOTION.fast,
                  )}
                >
                  <div className="font-medium truncate">{t.title}</div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    {t.questions.length} Q · {t.durationMinutes} min · {t.difficulty}
                  </div>
                </button>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border border-border text-muted-foreground">
                  {t.mode}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <ThemedEmptyState kind="mocks" />
        )}
      </div>
    </div>
  );
}
