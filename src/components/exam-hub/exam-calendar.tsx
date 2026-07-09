// Compact month-grid calendar highlighting the estimated exam window.

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import type { ExamInfo } from "@/lib/exam-catalog";
import { guessNextExamDate } from "@/lib/exam-hub/countdown";

export function ExamCalendar({ exam }: { exam: ExamInfo }) {
  const initial = guessNextExamDate(exam.importantDates) ?? new Date();
  const [cursor, setCursor] = useState(new Date(initial.getFullYear(), initial.getMonth(), 1));
  const grid = useMemo(() => buildMonthGrid(cursor), [cursor]);
  const highlightDate = initial.toDateString();
  const monthLabel = cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <section aria-labelledby="calendar-heading" className="rounded-3xl border border-border/70 bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
          <CalendarDays className="size-3.5 text-primary" /> Calendar
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setCursor(shift(cursor, -1))}
            className="rounded-md p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted"
          >
            <ChevronLeft className="size-4" />
          </button>
          <div id="calendar-heading" className="min-w-[140px] text-center text-sm font-semibold">{monthLabel}</div>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setCursor(shift(cursor, 1))}
            className="rounded-md p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1 text-[10px] uppercase tracking-widest font-bold text-muted-foreground text-center">
        {["S","M","T","W","T","F","S"].map((d, i) => <div key={i}>{d}</div>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {grid.map((d, i) => {
          const isCurrentMonth = d.getMonth() === cursor.getMonth();
          const isHighlight = d.toDateString() === highlightDate;
          const isToday = d.toDateString() === new Date().toDateString();
          return (
            <div
              key={i}
              className={[
                "aspect-square rounded-lg grid place-items-center text-xs tabular-nums",
                !isCurrentMonth && "text-muted-foreground/40",
                isCurrentMonth && "text-foreground",
                isToday && "ring-1 ring-primary/50",
                isHighlight && "bg-primary text-primary-foreground font-bold",
              ].filter(Boolean).join(" ")}
              aria-label={d.toDateString() + (isHighlight ? " — estimated exam window" : "")}
            >
              {d.getDate()}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">Highlighted day marks the estimated exam window.</p>
    </section>
  );
}

function shift(d: Date, months: number) {
  return new Date(d.getFullYear(), d.getMonth() + months, 1);
}

function buildMonthGrid(cursor: Date): Date[] {
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}
