import { Play, Clock } from "lucide-react";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";

/** Continue Learning shelf — always first when there are in-progress attempts. */
export function ContinueShelf({
  tests, attempts, onResume,
}: {
  tests: MockTest[];
  attempts: MockAttempt[];
  onResume: (a: MockAttempt) => void;
}) {
  const items = attempts
    .filter((a) => a.status === "in_progress")
    .map((a) => ({ attempt: a, test: tests.find((t) => t.id === a.testId) }))
    .filter((x): x is { attempt: MockAttempt; test: MockTest } => !!x.test);
  if (!items.length) return null;

  return (
    <section aria-label="Continue learning" className="space-y-2">
      <header className="px-1">
        <h2 className="font-heading font-semibold text-base">Continue Learning</h2>
        <p className="text-[11px] text-muted-foreground">Pick up exactly where you left off.</p>
      </header>
      <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-1 px-1">
        {items.map(({ attempt, test }) => {
          const answered = Object.values(attempt.answers).filter(
            (a) => a && (a.selected !== undefined || !!a.text),
          ).length;
          const total = test.questions.length;
          const pct = total ? Math.round((answered / total) * 100) : 0;
          const remainingSec = Math.max(0, test.durationMinutes * 60 - attempt.durationUsedSec);
          const remMin = Math.ceil(remainingSec / 60);
          return (
            <article
              key={attempt.id}
              className="snap-start w-[300px] shrink-0 rounded-2xl border border-amber-300/60 dark:border-amber-700/40 bg-gradient-to-br from-amber-50 to-white dark:from-amber-950/30 dark:to-slate-900 p-4 flex flex-col gap-3"
            >
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
                  In progress
                </div>
                <h3 className="mt-1 font-semibold text-sm line-clamp-2">{test.title}</h3>
              </div>
              <div className="text-xs text-muted-foreground flex flex-wrap gap-x-2 gap-y-1 tabular-nums">
                <span>{answered}/{total} answered</span>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-1"><Clock className="size-3" />{remMin} min left</span>
              </div>
              <div className="h-1.5 rounded-full bg-amber-100 dark:bg-amber-900/40 overflow-hidden" aria-hidden>
                <div className="h-full bg-amber-500" style={{ width: `${pct}%` }} />
              </div>
              <button
                onClick={() => onResume(attempt)}
                className="mt-auto bg-amber-500 hover:bg-amber-600 text-white px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1"
              >
                <Play className="size-3.5" /> Resume
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
