// Alternative-exam suggestions — surfaces adjacent exams the student may
// also qualify for, based on shared category / keywords.

import { Link } from "@tanstack/react-router";
import { Compass, ArrowRight } from "lucide-react";
import type { ExamInfo } from "@/lib/exam-catalog";
import { findAlternatives } from "@/lib/exam-hub/alternatives";

export function AlternativeExamsPanel({ exam }: { exam: ExamInfo }) {
  const suggestions = findAlternatives(exam, 4);
  if (!suggestions.length) return null;

  return (
    <section className="rounded-3xl border border-border/70 bg-card p-5">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
        <Compass className="size-3.5 text-primary" /> You might also consider
      </div>
      <h3 className="mt-1 font-heading text-xl font-bold">Alternative exams</h3>
      <div className="mt-4 grid sm:grid-cols-2 gap-3">
        {suggestions.map(({ exam: e, reason }) => (
          <Link key={e.id} to="/exam-hub/$examId" params={{ examId: e.id }} search={{ section: "dashboard" }}
                className="group rounded-2xl border border-border/60 bg-muted/20 p-4 hover:border-primary/40 hover:bg-muted/40 transition">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-bold text-foreground truncate">{e.name}</div>
                <div className="text-xs text-muted-foreground truncate">{e.fullName}</div>
              </div>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground group-hover:text-primary transition" />
            </div>
            <div className="mt-2 text-[11px] uppercase tracking-wide text-muted-foreground">{reason}</div>
          </Link>
        ))}
      </div>
    </section>
  );
}
