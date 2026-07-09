// Vertical timeline view of the exam lifecycle.

import { Circle, CheckCircle2 } from "lucide-react";
import type { ExamInfo } from "@/lib/exam-catalog";
import { guessNextExamDate } from "@/lib/exam-hub/countdown";

const STAGES = [
  { label: "Notification", offset: -120 },
  { label: "Application Start", offset: -110 },
  { label: "Application End", offset: -85 },
  { label: "Correction Window", offset: -80 },
  { label: "Admit Card", offset: -20 },
  { label: "Exam Date", offset: 0 },
  { label: "Answer Key", offset: 5 },
  { label: "Objection Window", offset: 10 },
  { label: "Result", offset: 45 },
  { label: "Merit List", offset: 60 },
  { label: "Counselling", offset: 90 },
  { label: "Document Verification", offset: 110 },
  { label: "Joining", offset: 150 },
];

export function ExamTimeline({ exam }: { exam: ExamInfo }) {
  const base = guessNextExamDate(exam.importantDates) ?? new Date();
  const now = new Date();
  return (
    <section aria-labelledby="timeline-heading" className="rounded-3xl border border-border/70 bg-card p-5">
      <div className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground">Timeline</div>
      <h3 id="timeline-heading" className="mt-1 font-heading text-xl font-bold">{exam.name} lifecycle</h3>
      <ol className="mt-5 relative border-l border-border/60 pl-6 space-y-4">
        {STAGES.map((s) => {
          const d = new Date(base); d.setDate(d.getDate() + s.offset);
          const past = d < now;
          return (
            <li key={s.label} className="relative">
              <span className="absolute -left-[27px] top-1 grid place-items-center rounded-full bg-card border border-border/60 size-5">
                {past ? <CheckCircle2 className="size-3.5 text-emerald-500" /> : <Circle className="size-3.5 text-muted-foreground" />}
              </span>
              <div className="text-sm font-medium text-foreground">{s.label}</div>
              <div className="text-[11px] text-muted-foreground tabular-nums">
                {d.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
