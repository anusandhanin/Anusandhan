import { Play, RotateCcw, Eye, Bookmark, Copy, Trash2, Sparkles, Clock } from "lucide-react";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";
import { EXAM_TEMPLATES } from "@/lib/mock-tests";
import { bestAccuracy, categorize, CATEGORY_META, statusFor } from "./categorize";

export type TestCardAction = {
  onStart: (t: MockTest) => void;
  onResume?: (a: MockAttempt) => void;
  onReview?: (a: MockAttempt) => void;
  onToggleBookmark: (t: MockTest) => void;
  onDuplicate: (t: MockTest) => void;
  onDelete: (t: MockTest) => void;
};

const isAiGenerated = (t: MockTest) =>
  !!t.sourceLabel && /adaptive|quick|weak|revision|simulation|smart|ai/i.test(t.sourceLabel);

export function TestCard({
  test, attempts, actions, compact = false,
}: {
  test: MockTest;
  attempts: MockAttempt[];
  actions: TestCardAction;
  compact?: boolean;
}) {
  const status = statusFor(test, attempts);
  const best = bestAccuracy(test.id, attempts);
  const inProgress = attempts.find((a) => a.testId === test.id && a.status === "in_progress");
  const lastSubmitted = [...attempts]
    .filter((a) => a.testId === test.id && a.status === "submitted")
    .sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0))[0];
  const cat = categorize(test);
  const examLabel = EXAM_TEMPLATES.find((e) => e.id === test.exam)?.label || test.exam;

  return (
    <article
      className={`snap-start flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-indigo-300 dark:hover:border-indigo-700 hover:shadow-md ${
        compact ? "w-[280px] shrink-0" : "w-full"
      }`}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
            <span>{CATEGORY_META[cat].label}</span>
            {isAiGenerated(test) && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5">
                <Sparkles className="size-2.5" /> AI
              </span>
            )}
          </div>
          <h3 className="mt-1 font-semibold text-sm line-clamp-2">{test.title}</h3>
          <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">
            {examLabel}{test.subject ? ` · ${test.subject}` : ""}
          </p>
        </div>
        <button
          aria-label={test.pinned ? "Remove bookmark" : "Bookmark"}
          onClick={() => actions.onToggleBookmark(test)}
          className="p-1 rounded hover:bg-muted shrink-0"
        >
          <Bookmark
            className={`size-4 ${test.pinned ? "text-indigo-600 dark:text-indigo-400 fill-current" : "text-muted-foreground"}`}
          />
        </button>
      </header>

      <div className="text-xs text-muted-foreground flex flex-wrap gap-x-2 gap-y-1 tabular-nums">
        <span>{test.questions.length} Q</span><span aria-hidden>·</span>
        <span className="inline-flex items-center gap-1"><Clock className="size-3" />{test.durationMinutes} min</span>
        <span aria-hidden>·</span>
        <span className="capitalize">{test.difficulty}</span>
        {status === "completed" && (
          <>
            <span aria-hidden>·</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Best {Math.round(best)}%</span>
          </>
        )}
        {status === "in_progress" && (
          <>
            <span aria-hidden>·</span>
            <span className="text-amber-600 dark:text-amber-400 font-semibold">In progress</span>
          </>
        )}
      </div>

      {status === "completed" && (
        <div className="h-1 rounded-full bg-muted overflow-hidden" aria-hidden>
          <div className="h-full bg-emerald-500" style={{ width: `${Math.round(best)}%` }} />
        </div>
      )}

      <footer className="flex items-center gap-1 mt-auto pt-2 border-t border-border">
        {status === "in_progress" && inProgress && actions.onResume ? (
          <button
            onClick={() => actions.onResume!(inProgress)}
            className="flex-1 bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1"
          >
            <Play className="size-3" /> Resume
          </button>
        ) : status === "completed" ? (
          <>
            {lastSubmitted && actions.onReview && (
              <button
                onClick={() => actions.onReview!(lastSubmitted)}
                className="flex-1 border border-border hover:bg-muted px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1"
              >
                <Eye className="size-3" /> Review
              </button>
            )}
            <button
              onClick={() => actions.onStart(test)}
              className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1"
            >
              <RotateCcw className="size-3" /> Retake
            </button>
          </>
        ) : (
          <button
            onClick={() => actions.onStart(test)}
            className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1"
          >
            <Play className="size-3" /> Start
          </button>
        )}
        <button
          aria-label="Duplicate"
          onClick={() => actions.onDuplicate(test)}
          className="p-1.5 rounded-lg hover:bg-muted"
        >
          <Copy className="size-3.5" />
        </button>
        <button
          aria-label="Delete"
          onClick={() => actions.onDelete(test)}
          className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950 text-rose-600"
        >
          <Trash2 className="size-3.5" />
        </button>
      </footer>
    </article>
  );
}
