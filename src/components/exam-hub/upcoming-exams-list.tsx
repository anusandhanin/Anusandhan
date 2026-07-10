// Upcoming exam events — derives a per-exam lifecycle timeline from the
// catalog `importantDates` string until real event tables are populated.

import { CalendarDays, Bookmark, ExternalLink } from "lucide-react";
import type { ExamInfo } from "@/lib/exam-catalog";
import { computeCountdown, guessNextExamDate } from "@/lib/exam-hub/countdown";

const LIFECYCLE = [
  "Notification", "Application Start", "Application End", "Correction Window",
  "Admit Card", "Exam Date", "Answer Key", "Result", "Counselling",
] as const;

export function UpcomingExamsList({ exam }: { exam: ExamInfo }) {
  const base = guessNextExamDate(exam.importantDates) ?? new Date();
  const events = LIFECYCLE.map((label, i) => {
    const date = new Date(base);
    // rough offsets around exam date
    const offsets = [-120, -110, -85, -80, -20, 0, 5, 45, 90];
    date.setDate(date.getDate() + offsets[i]);
    return { label, date };
  });
  const now = new Date();

  return (
    <section aria-labelledby="upcoming-heading" className="rounded-3xl border border-border/70 bg-card p-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
            <CalendarDays className="size-3.5 text-primary" /> Upcoming events
          </div>
          <h3 id="upcoming-heading" className="mt-1 font-heading text-xl font-bold">{exam.name} · lifecycle</h3>
        </div>
        <button
          type="button"
          disabled
          aria-label="Add to calendar (coming soon)"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground cursor-not-allowed opacity-70"
        >
          Add to Calendar <ExternalLink className="size-3.5" aria-hidden />
        </button>

      </div>
      <ol className="mt-4 space-y-2">
        {events.map((e) => {
          const cd = computeCountdown(e.date, now);
          const tone = cd.isPast
            ? "bg-muted text-muted-foreground"
            : cd.days < 14
              ? "bg-amber-500/10 text-amber-700 dark:text-amber-300"
              : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
          return (
            <li key={e.label} className="flex items-center gap-3 rounded-xl border border-border/60 px-4 py-3">
              <div className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-widest ${tone}`}>
                {cd.isPast ? "Done" : `${cd.days}d`}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-foreground">{e.label}</div>
                <div className="text-[11px] text-muted-foreground tabular-nums">
                  {e.date.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })}
                </div>
              </div>
              <button
                type="button"
                aria-label={`Bookmark ${e.label}`}
                className="rounded-md p-2 text-muted-foreground hover:text-foreground hover:bg-muted transition"
              >
                <Bookmark className="size-4" />
              </button>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-[11px] text-muted-foreground">
        Dates are estimated from official cycles until the notification lands. Bookmark any to get reminders.
      </p>
    </section>
  );
}
