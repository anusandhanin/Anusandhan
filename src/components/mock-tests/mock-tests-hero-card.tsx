/**
 * Mock Tests Hero Card — first-class Mock Tests surface for Classroom
 * and Exam Hub. Shares one shared engine (/ai/mock-tests) via the
 * orchestrator; no duplicate routes or analytics.
 */

import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  GraduationCap, Play, PlusCircle, Sparkles, Target, Trophy,
  BarChart3, AlertTriangle, ArrowRight, Timer, ClipboardList,
  BookMarked, Zap, Gauge,
} from "lucide-react";
import {
  loadAttempts,
  loadTests,
  type MockAttempt,
  type MockTest,
} from "@/lib/mock-tests";
import {
  launchLinkProps,
  getResumeState,
  toLaunchPayload,
  type MockLaunchContext,
  type MockLaunchMode,
  type ResumeState,
} from "@/lib/mock-tests/orchestrator";
import { ResumeStrip } from "./resume-strip";
import { cn } from "@/lib/utils";

type Variant = "classroom" | "exam-hub";

export interface MockTestsHeroCardProps {
  variant: Variant;
  /** Scope hint used when no active attempt exists. */
  context?: {
    examId?: string;
    examName?: string;
    subject?: string;
    chapter?: string;
  };
}

interface Stats {
  attempts: number;
  recentScorePct: number | null;
  bestScorePct: number | null;
  accuracyPct: number | null;
  weakTopics: string[];
}

function computeStats(tests: MockTest[], attempts: MockAttempt[], scope?: MockTestsHeroCardProps["context"]): Stats {
  const testById = new Map(tests.map((t) => [t.id, t]));
  let submitted = attempts.filter((a) => a.status === "submitted");
  if (scope?.examName) {
    submitted = submitted.filter((a) => testById.get(a.testId)?.exam === scope.examName);
  }
  if (scope?.subject) {
    submitted = submitted.filter((a) => testById.get(a.testId)?.subject === scope.subject);
  }
  if (scope?.chapter) {
    submitted = submitted.filter((a) => testById.get(a.testId)?.chapters?.includes(scope.chapter!));
  }
  const scored = submitted
    .filter((a) => typeof a.score === "number" && typeof a.maxScore === "number" && (a.maxScore ?? 0) > 0)
    .map((a) => Math.round(((a.score as number) / (a.maxScore as number)) * 100));
  const acc = submitted
    .filter((a) => typeof a.accuracy === "number")
    .map((a) => Math.round((a.accuracy as number) * 100));
  const recent = submitted.sort((a, b) => (b.submittedAt ?? 0) - (a.submittedAt ?? 0))[0];
  const recentPct = recent && recent.maxScore
    ? Math.round(((recent.score ?? 0) / recent.maxScore) * 100)
    : null;
  // Weak topics: tally chapters from tests where accuracy < 60%.
  const weakTally = new Map<string, number>();
  submitted.forEach((a) => {
    if (typeof a.accuracy !== "number" || a.accuracy >= 0.6) return;
    const t = testById.get(a.testId);
    (t?.chapters ?? []).forEach((c) => weakTally.set(c, (weakTally.get(c) ?? 0) + 1));
  });
  const weakTopics = [...weakTally.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([c]) => c);
  return {
    attempts: submitted.length,
    recentScorePct: recentPct,
    bestScorePct: scored.length ? Math.max(...scored) : null,
    accuracyPct: acc.length ? Math.round(acc.reduce((s, v) => s + v, 0) / acc.length) : null,
    weakTopics,
  };
}

export function MockTestsHeroCard({ variant, context }: MockTestsHeroCardProps) {
  const [resume, setResume] = useState<ResumeState | null>(null);
  const [tests, setTests] = useState<MockTest[]>([]);
  const [attempts, setAttempts] = useState<MockAttempt[]>([]);

  useEffect(() => {
    setResume(getResumeState());
    setTests(loadTests());
    setAttempts(loadAttempts());
  }, []);

  const stats = useMemo(() => computeStats(tests, attempts, context), [tests, attempts, context]);

  return (
    <article
      aria-labelledby="mock-tests-hero-heading"
      className="rounded-3xl border border-border bg-card p-5 sm:p-6 shadow-[var(--shadow-card,0_1px_2px_rgba(0,0,0,0.04))]"
    >
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-primary">
            <GraduationCap className="size-3.5" aria-hidden /> Mock Tests
            {variant === "exam-hub" && context?.examName && (
              <span className="text-muted-foreground normal-case font-medium tracking-normal">
                · {context.examName}
              </span>
            )}
            {variant === "classroom" && (context?.chapter || context?.subject) && (
              <span className="text-muted-foreground normal-case font-medium tracking-normal">
                · {context.chapter ?? context.subject}
              </span>
            )}
          </div>
          <h2 id="mock-tests-hero-heading" className="mt-1 font-heading text-xl sm:text-2xl font-extrabold text-foreground">
            {variant === "exam-hub" ? "Exam-grade Mock Tests" : "Mock Tests"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground max-w-xl">
            {variant === "exam-hub"
              ? "Full-length, sectional, PYQ-pattern and adaptive mocks — all in one engine."
              : "Chapter and subject mocks with instant AI review, timer, and analysis."}
          </p>
        </div>
      </header>

      {resume && (
        <div className="mt-4">
          <ResumeStrip resume={resume} origin={variant === "exam-hub" ? "exam-hub" : "classroom"} compact />
        </div>
      )}

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {(variant === "classroom"
          ? classroomActions(context)
          : examHubActions(context)
        ).map((a) => (
          <ActionButton key={a.label} action={a} />
        ))}
      </div>

      <dl className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat icon={Trophy} label="Recent" value={fmtPct(stats.recentScorePct)} />
        <Stat icon={Zap} label="Best" value={fmtPct(stats.bestScorePct)} />
        <Stat icon={Target} label="Accuracy" value={fmtPct(stats.accuracyPct)} />
        <Stat
          icon={variant === "exam-hub" ? Gauge : BarChart3}
          label={variant === "exam-hub" ? "Readiness" : "Attempts"}
          value={variant === "exam-hub" ? readinessLabel(stats) : String(stats.attempts)}
        />
      </dl>

      {stats.weakTopics.length > 0 && (
        <div className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-3">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
            <AlertTriangle className="size-3.5" aria-hidden /> Weak Topics
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {stats.weakTopics.map((t) => (
              <span key={t} className="inline-flex items-center rounded-full bg-background/60 border border-amber-500/30 px-2 py-0.5 text-xs font-medium">
                {t}
              </span>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}

type Action = { label: string; icon: any; ctx: MockLaunchContext; primary?: boolean };

function classroomActions(context?: MockTestsHeroCardProps["context"]): Action[] {
  const scope = { origin: "classroom" as const, ...context };
  return [
    { label: "Create Test", icon: PlusCircle, ctx: { scope: "chapter", mode: "topic", ...scope }, primary: true },
    { label: "AI Generate", icon: Sparkles, ctx: { scope: "chapter", mode: "adaptive", ...scope } },
    { label: "PYQ Pattern", icon: BookMarked, ctx: { scope: "chapter", mode: "pyq", ...scope } },
    { label: "Full-Length", icon: ClipboardList, ctx: { scope: "subject", mode: "full", ...scope } },
  ];
}

function examHubActions(context?: MockTestsHeroCardProps["context"]): Action[] {
  const scope = { origin: "exam-hub" as const, ...context };
  return [
    { label: "Full-Length", icon: ClipboardList, ctx: { scope: "exam", mode: "full", ...scope }, primary: true },
    { label: "Sectional", icon: BarChart3, ctx: { scope: "exam", mode: "sectional", ...scope } },
    { label: "PYQ Pattern", icon: BookMarked, ctx: { scope: "exam", mode: "pyq", ...scope } },
    { label: "Adaptive", icon: Sparkles, ctx: { scope: "exam", mode: "adaptive", ...scope } },
  ];
}

function ActionButton({ action }: { action: Action }) {
  const link = launchLinkProps(toLaunchPayload(action.ctx));
  return (
    <Link
      to={link.to}
      onClick={link.onClick}
      className={cn(
        "inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition",
        action.primary
          ? "bg-brand text-brand-foreground hover:opacity-90"
          : "bg-muted/60 hover:bg-muted text-foreground",
      )}
    >
      <action.icon className="size-4" aria-hidden />
      {action.label}
    </Link>
  );
}

function Stat({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-background/40 p-3">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-bold text-muted-foreground">
        <Icon className="size-3" aria-hidden /> {label}
      </div>
      <div className="mt-1 font-heading text-lg font-extrabold tabular-nums">{value}</div>
    </div>
  );
}

function fmtPct(v: number | null): string {
  return v == null ? "—" : `${v}%`;
}

function readinessLabel(stats: Stats): string {
  if (stats.attempts === 0) return "—";
  const base = stats.accuracyPct ?? stats.recentScorePct ?? 0;
  return `+${Math.min(30, Math.round(base / 3))}`;
}

// Keep import used to avoid tree-shaking Play in some setups.
export const __play = Play;
export const __timer = Timer;
