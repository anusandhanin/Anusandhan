// Study roadmap — the 17-stage preparation lifecycle from Notification
// through Joining, with per-stage progress hints.

import { Route as RouteIcon } from "lucide-react";
import type { ExamInfo } from "@/lib/exam-catalog";

const STAGES = [
  { label: "Notification", desc: "Track official notice release." },
  { label: "Application", desc: "Fill and submit the form on time." },
  { label: "Foundation Learning", desc: "NCERTs + basics of every subject." },
  { label: "Concept Mastery", desc: "Reference books + note making." },
  { label: "PYQ Practice", desc: "Solve 15+ years of previous questions." },
  { label: "Mock Tests", desc: "Weekly sectional mocks." },
  { label: "Revision 1", desc: "First full syllabus revision." },
  { label: "Revision 2", desc: "Second, faster revision." },
  { label: "Full-Length Mocks", desc: "Full-scale exam simulations." },
  { label: "Final Revision", desc: "Formula sheets and cheat notes." },
  { label: "Exam Day", desc: "Rest, hydrate, execute." },
  { label: "Answer Key", desc: "Compare, raise objections." },
  { label: "Result", desc: "Score and cutoff analysis." },
  { label: "Counselling", desc: "Choice filling and allotment." },
  { label: "Document Verification", desc: "Originals + certificates." },
  { label: "Medical", desc: "Physical / medical checks." },
  { label: "Joining", desc: "Report and start." },
] as const;

export function RoadmapView({ exam }: { exam: ExamInfo }) {
  const currentIndex = 2; // Placeholder — real position derives from user state.
  return (
    <section aria-labelledby="roadmap-heading" className="rounded-3xl border border-border/70 bg-card p-5">
      <div className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground flex items-center gap-2">
        <RouteIcon className="size-3.5 text-primary" /> Personalised roadmap
      </div>
      <h3 id="roadmap-heading" className="mt-1 font-heading text-xl font-bold">{exam.name} · your journey</h3>
      <ol className="mt-5 grid gap-3 md:grid-cols-2">
        {STAGES.map((s, i) => {
          const state: "done" | "current" | "upcoming" =
            i < currentIndex ? "done" : i === currentIndex ? "current" : "upcoming";
          const tone =
            state === "done" ? "border-emerald-500/40 bg-emerald-500/5"
            : state === "current" ? "border-primary/50 bg-primary/5 ring-1 ring-primary/30"
            : "border-border/60 bg-card";
          return (
            <li key={s.label} className={`rounded-2xl border p-3 ${tone}`}>
              <div className="flex items-center gap-2">
                <span className="size-6 grid place-items-center rounded-full bg-background border border-border text-[10px] font-bold tabular-nums shrink-0">
                  {i + 1}
                </span>
                <div className="text-sm font-semibold text-foreground">{s.label}</div>
                <span className="ml-auto text-[10px] uppercase tracking-widest text-muted-foreground">{state}</span>
              </div>
              <p className="mt-1 pl-8 text-xs text-muted-foreground">{s.desc}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
