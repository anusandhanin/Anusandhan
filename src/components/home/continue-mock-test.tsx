// Home ↔ Mock Test bridge: surfaces the last in-progress mock test with a
// one-click resume into the Mock Test Studio (/ai/mock-tests). Mirrors the
// ContinueInClassroom card so Mock Tests are a first-class Continue surface.

import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, GraduationCap, Timer } from "lucide-react";
import {
  loadAttempts,
  loadContinue,
  loadTests,
  type MockAttempt,
  type MockTest,
} from "@/lib/mock-tests";

type Resume = {
  test: MockTest;
  attempt: MockAttempt;
  answered: number;
  total: number;
  pct: number;
  remainingMin: number;
};

function readResume(): Resume | null {
  if (typeof window === "undefined") return null;
  const id = loadContinue();
  if (!id) return null;
  const attempts = loadAttempts();
  const attempt = attempts.find((a) => a.id === id && a.status === "in_progress");
  if (!attempt) return null;
  const tests = loadTests();
  const test = tests.find((t) => t.id === attempt.testId);
  if (!test) return null;
  const answered = Object.values(attempt.answers).filter(
    (a) => a && (a.selected !== undefined || !!a.text),
  ).length;
  const total = test.questions.length;
  const pct = total ? Math.round((answered / total) * 100) : 0;
  const remainingSec = Math.max(0, test.durationMinutes * 60 - attempt.durationUsedSec);
  return { test, attempt, answered, total, pct, remainingMin: Math.ceil(remainingSec / 60) };
}

export function ContinueMockTest() {
  const [resume, setResume] = useState<Resume | null>(null);
  useEffect(() => { setResume(readResume()); }, []);

  if (!resume) return null;
  const { test, answered, total, pct, remainingMin } = resume;
  const remaining = Math.max(0, total - answered);

  return (
    <Link
      to="/ai/mock-tests"
      className="group block rounded-2xl border border-border/60 bg-card p-5 sm:p-6 shadow-[var(--shadow-card,0_1px_2px_rgba(0,0,0,0.04))] hover:-translate-y-0.5 hover:shadow-[var(--shadow-pop,0_24px_48px_-24px_rgba(15,23,42,0.28))] transition-[transform,box-shadow] duration-[220ms] [transition-timing-function:var(--ease-calm)] motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={`Continue Mock Test: ${test.title}`}
    >
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
        <GraduationCap className="size-3.5" aria-hidden /> Continue Mock Test
      </div>
      <div className="mt-2 flex items-center justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-foreground leading-tight truncate">
            {test.title}
          </h2>
          <div className="mt-1 inline-flex items-center gap-3 text-sm text-muted-foreground tabular-nums">
            <span>{pct}% · {remaining} question{remaining === 1 ? "" : "s"} remaining</span>
            <span className="inline-flex items-center gap-1">
              <Timer className="size-3.5" aria-hidden /> {remainingMin} min left
            </span>
          </div>
          <div className="mt-2 h-1.5 w-56 max-w-full rounded-full bg-muted overflow-hidden" aria-hidden>
            <div className="h-full bg-brand transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary shrink-0">
          Resume <ArrowRight className="size-4 group-hover:translate-x-0.5 transition-transform" aria-hidden />
        </span>
      </div>
    </Link>
  );
}
