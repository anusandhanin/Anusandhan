import { BarChart3, TrendingUp } from "lucide-react";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";
import type { MockDashboardMetrics } from "./metrics";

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
          <ul className="space-y-2">
            {recentAttempts.map((a, i) => {
              const t = metrics.recentTests.find((x) => x.id === a.testId)
                ?? metrics.submittedAttempts.find((x) => x.id === a.id)
                ? metrics.recentTests.find((x) => x.id === a.testId)
                : undefined;
              const prev = recentAttempts[i + 1];
              const delta = prev ? (a.accuracy || 0) - (prev.accuracy || 0) : 0;
              return (
                <li
                  key={a.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-muted/40 hover:bg-muted motion-safe:transition-colors"
                >
                  <button
                    onClick={() => onReview(a)}
                    className="text-left min-w-0 flex-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded"
                  >
                    <div className="font-medium truncate">{t?.title || "Test"}</div>
                    <div className="text-xs text-muted-foreground tabular-nums">
                      {new Date(a.submittedAt || a.startedAt).toLocaleDateString()}
                    </div>
                  </button>
                  <div className="text-right tabular-nums shrink-0">
                    <div className="font-semibold">
                      {a.score}/{a.maxScore}
                    </div>
                    <div
                      className={`text-xs inline-flex items-center gap-1 ${
                        delta > 0 ? "text-emerald-600" : delta < 0 ? "text-rose-600" : "text-muted-foreground"
                      }`}
                    >
                      {delta !== 0 && (
                        <TrendingUp className={`size-3 ${delta < 0 ? "rotate-180" : ""}`} aria-hidden />
                      )}
                      {a.accuracy}%
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No attempts yet.</p>
        )}
      </div>

      <div className="p-6 rounded-3xl bg-card border border-border">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-heading font-semibold">Recent mock tests</h3>
          <button
            onClick={onLibrary}
            className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded"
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
                  className="text-left min-w-0 flex-1 hover:text-indigo-600 dark:hover:text-indigo-400 motion-safe:transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded"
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
          <p className="text-sm text-muted-foreground">No mock tests yet.</p>
        )}
      </div>
    </div>
  );
}
