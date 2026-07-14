/**
 * Resume strip — rich metadata row for an in-progress Mock Test.
 * Shared by Home (Continue Mock Test), Classroom hero, and Exam Hub hero.
 */

import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Clock, Layers, Timer } from "lucide-react";
import type { ResumeState } from "@/lib/mock-tests/orchestrator";
import { launchLinkProps, formatLastOpened } from "@/lib/mock-tests/orchestrator";

export function ResumeStrip({
  resume,
  origin = "home",
  compact = false,
}: {
  resume: ResumeState;
  origin?: "home" | "classroom" | "exam-hub";
  compact?: boolean;
}) {
  const link = launchLinkProps({
    source: origin,
    mode: "resume",
    scope: "generic",
    metadata: { attemptId: resume.attempt.id },
  });
  return (
    <Link
      to={link.to}
      onClick={link.onClick}
      aria-label={`Resume Mock Test: ${resume.test.title}`}
      className="group block rounded-2xl border border-border/60 bg-card p-4 sm:p-5 hover:-translate-y-0.5 hover:shadow-md transition"
    >
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
        <Timer className="size-3.5" aria-hidden /> Continue Mock Test
      </div>
      <div className="mt-1.5 flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <h3 className="font-heading text-base sm:text-lg font-extrabold truncate">
            {resume.test.title}
          </h3>
          <MetaRow resume={resume} />
          {!compact && (
            <div className="mt-2 h-1.5 w-56 max-w-full rounded-full bg-muted overflow-hidden" aria-hidden>
              <div className="h-full bg-brand transition-all" style={{ width: `${resume.pct}%` }} />
            </div>
          )}
        </div>
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary shrink-0">
          Resume <ArrowRight className="size-4 group-hover:translate-x-0.5 transition-transform" aria-hidden />
        </span>
      </div>
    </Link>
  );
}

function MetaRow({ resume }: { resume: ResumeState }) {
  const parts: string[] = [resume.examLabel];
  if (resume.subjectLabel) parts.push(resume.subjectLabel);
  if (resume.chapterLabel) parts.push(resume.chapterLabel);
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
      <span className="inline-flex items-center gap-1">
        <BookOpen className="size-3.5" aria-hidden /> {parts.join(" · ")}
      </span>
      <span className="inline-flex items-center gap-1">
        <Layers className="size-3.5" aria-hidden /> {resume.pct}% · {resume.remainingQuestions} left
      </span>
      <span className="inline-flex items-center gap-1">
        <Timer className="size-3.5" aria-hidden /> {resume.remainingMin} min
      </span>
      <span className="inline-flex items-center gap-1">
        <Clock className="size-3.5" aria-hidden /> {formatLastOpened(resume.lastOpenedAt)}
      </span>
    </div>
  );
}
