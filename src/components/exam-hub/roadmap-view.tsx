// Study roadmap — 17-stage lifecycle + auto-generated personalised
// milestones seeded from the student's weak areas and readiness score.

import { Route as RouteIcon, Sparkles, Target, RefreshCw, Wand2 } from "lucide-react";
import type { ExamInfo } from "@/lib/exam-catalog";
import { useStudentIntelligence } from "@/lib/student-intelligence";
import {
  generatePersonalizedRoadmap,
  type PersonalMilestone,
} from "@/lib/exam-hub/personalized-roadmap";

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

const CAT_ICON: Record<PersonalMilestone["category"], any> = {
  foundation: Target,
  practice: Sparkles,
  revision: RefreshCw,
  mocks: Wand2,
};

const PRIORITY_TONE: Record<PersonalMilestone["priority"], string> = {
  high: "border-rose-500/40 bg-rose-500/5",
  medium: "border-amber-500/40 bg-amber-500/5",
  low: "border-border/60 bg-card",
};

function stageFromReadiness(readiness: number): number {
  if (readiness >= 85) return 9;
  if (readiness >= 70) return 8;
  if (readiness >= 55) return 6;
  if (readiness >= 40) return 4;
  if (readiness >= 20) return 3;
  return 2;
}

export function RoadmapView({ exam }: { exam: ExamInfo }) {
  const { data: si } = useStudentIntelligence();
  const readiness = si?.performance?.exam_readiness ?? 0;
  const weak = (si?.mastery?.weak ?? []).map((w) => ({
    title: w.title, chapter: w.chapter, mastery: w.mastery,
  }));
  const milestones = generatePersonalizedRoadmap(exam.syllabusOutline, weak, readiness);
  const currentIndex = stageFromReadiness(readiness);

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-border/70 bg-card p-5">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
          <Sparkles className="size-3.5 text-primary" /> Personalised milestones
        </div>
        <h3 className="mt-1 font-heading text-xl font-bold">Your next {milestones.length} steps</h3>
        <ol className="mt-4 grid gap-3 md:grid-cols-2">
          {milestones.map((m, i) => {
            const Icon = CAT_ICON[m.category];
            return (
              <li key={m.id} className={`rounded-2xl border p-3 ${PRIORITY_TONE[m.priority]}`}>
                <div className="flex items-center gap-2">
                  <span className="size-6 grid place-items-center rounded-full bg-background border border-border text-[10px] font-bold tabular-nums shrink-0">
                    {i + 1}
                  </span>
                  <Icon className="size-3.5 text-primary shrink-0" />
                  <div className="text-sm font-semibold text-foreground">{m.title}</div>
                  <span className="ml-auto text-[10px] uppercase tracking-widest text-muted-foreground">{m.priority}</span>
                </div>
                <p className="mt-1 pl-8 text-xs text-muted-foreground">{m.detail}</p>
                <p className="mt-1 pl-8 text-[10px] uppercase tracking-widest text-muted-foreground">~{m.durationDays} days · {m.category}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="roadmap-heading" className="rounded-3xl border border-border/70 bg-card p-5">
        <div className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground flex items-center gap-2">
          <RouteIcon className="size-3.5 text-primary" /> Preparation lifecycle
        </div>
        <h3 id="roadmap-heading" className="mt-1 font-heading text-xl font-bold">{exam.name} · full journey</h3>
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
    </div>
  );
}
