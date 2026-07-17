/**
 * ExamCard — simple exam context. Exam · readiness · next milestone.
 */
import { Link } from "@tanstack/react-router";
import { ArrowRight, Target } from "lucide-react";
import { useRamanContext } from "@/lib/raman-context";

export function ExamCard() {
  const ctx = useRamanContext();
  const exam = ctx.exam;
  if (!exam) return null;
  const readiness = Math.round(ctx.si?.performance?.exam_readiness ?? 0);
  const rec = ctx.si?.recommendations?.[0];
  const milestone = rec?.title ?? "Attempt a mock to set a baseline";

  return (
    <Link
      to="/exam-hub"
      className="group flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-sm hover:border-foreground/20 transition"
      aria-label="Open exam hub"
    >
      <div className="size-10 rounded-xl bg-muted grid place-items-center shrink-0">
        <Target className="size-5 text-foreground" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          Current exam
        </div>
        <div className="mt-0.5 text-sm font-semibold truncate">
          {exam?.short_name ?? exam?.name ?? "Select an exam"}
          <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold tabular-nums text-foreground/80">
            {readiness}% ready
          </span>
        </div>
        <div className="text-xs text-muted-foreground truncate">{milestone}</div>
      </div>
      <ArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground" />
    </Link>
  );
}
