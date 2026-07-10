// Home → Exam Hub surface. Shows the student's active exam, countdown-style
// context if available, and pending prep hooks — otherwise nudges to pick
// an exam. Purely presentational: consumes existing exam-context hooks.

import { Link } from "@tanstack/react-router";
import { ArrowRight, GraduationCap, Target } from "lucide-react";
import { useSelectedExam } from "@/lib/exam-context";
import { AppCard } from "@/components/app/ui";

export function ExamSurface() {
  const { exam, loading, hasSelection } = useSelectedExam();
  if (loading) {
    return <div className="h-28 rounded-2xl bg-muted/40 animate-pulse" />;
  }

  return (
    <AppCard
      as="section"
      aria-labelledby="exam-surface-heading"
      padding="md"
      hoverLift
    >
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
        <GraduationCap className="size-3.5" aria-hidden /> Exam Hub
      </div>

      {hasSelection && exam ? (
        <div className="mt-2 flex items-center justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <h2 id="exam-surface-heading" className="font-heading text-xl sm:text-2xl font-bold text-foreground truncate">
              {exam.name}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground line-clamp-1">
              {exam.authority ?? "Track readiness, PYQs, mocks and important dates."}
            </p>
          </div>
          <Link
            to="/exam-hub"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary shrink-0 hover:underline"
          >
            Open Exam Hub <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      ) : (
        <div className="mt-2 flex items-center justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <h2 id="exam-surface-heading" className="font-heading text-lg sm:text-xl font-semibold text-foreground">
              Pick your exam to unlock readiness
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Countdowns, PYQs, mocks and current affairs — personalised to your goal.
            </p>
          </div>
          <Link
            to="/exam-hub"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary shrink-0 hover:underline"
          >
            <Target className="size-4" aria-hidden /> Choose exam
          </Link>
        </div>
      )}
    </section>
  );
}
