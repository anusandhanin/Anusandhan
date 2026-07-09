// Today's Mission — surfaces a small list of high-leverage tasks derived
// from the syllabus. Placeholder for the eventual daily_missions integration.

import { CheckCircle2, Circle, ListChecks, Timer } from "lucide-react";
import type { ExamInfo } from "@/lib/exam-catalog";

export function TodaysMission({ exam }: { exam: ExamInfo }) {
  const tasks = deriveDailyTasks(exam);
  return (
    <section aria-labelledby="todays-mission-heading" className="rounded-3xl border border-border/70 bg-card p-5">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
        <ListChecks className="size-3.5 text-primary" /> Today's mission
      </div>
      <h3 id="todays-mission-heading" className="mt-1 font-heading text-lg font-semibold">
        {tasks.length} focused steps · about {tasks.reduce((n, t) => n + t.minutes, 0)} min
      </h3>
      <ul className="mt-4 divide-y divide-border/60">
        {tasks.map((t) => (
          <li key={t.id} className="flex items-start gap-3 py-3">
            {t.done ? (
              <CheckCircle2 className="size-4 text-emerald-500 mt-0.5 shrink-0" aria-hidden />
            ) : (
              <Circle className="size-4 text-muted-foreground mt-0.5 shrink-0" aria-hidden />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-sm text-foreground">{t.title}</div>
              <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                <Timer className="size-3" /> {t.minutes} min
                <span aria-hidden>·</span>
                <span className="uppercase tracking-widest font-bold">{t.tag}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function deriveDailyTasks(exam: ExamInfo) {
  const first = exam.syllabusOutline[0] ?? "Foundation chapter";
  const second = exam.syllabusOutline[1] ?? "Practice set";
  return [
    { id: "t1", title: `Read one topic from ${truncate(first, 40)}`, minutes: 25, tag: "learn", done: false },
    { id: "t2", title: `Solve 20 PYQs from ${truncate(second, 40)}`, minutes: 30, tag: "practice", done: false },
    { id: "t3", title: "Revise formula sheet from yesterday", minutes: 10, tag: "revise", done: false },
    { id: "t4", title: "Attempt a 15-minute sectional mock", minutes: 15, tag: "mock", done: false },
  ];
}

function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
