// Mock Test Studio — premium below-hero sections.
// All sections consume the shared MockDashboardMetrics view-model and the
// selected exam profile. No AI marketing wording. Warm white surface,
// rounded cards, soft shadows.

import { useMemo, useState } from "react";
import {
  Flame, Zap, Gauge, Calendar, TrendingUp, TrendingDown,
  Play, RotateCcw, Target, Timer, CheckCircle2, Circle,
  BookOpen, Wand2, Sparkles, ArrowRight, Trophy, Medal,
  Crown, Star, Shield, Rocket, Award, MessageSquare, X,
  Brain, HelpCircle, GraduationCap,
} from "lucide-react";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";
import { QTYPE_META, EXAM_TEMPLATES } from "@/lib/mock-tests";
import type { MockDashboardMetrics } from "./metrics";
import { cn } from "@/lib/utils";
import { MOTION } from "@/lib/motion-tokens";

/* =================================================================== */
/*  1. Intelligence Strip                                              */
/* =================================================================== */

type StripCard = {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone: "warm" | "sky" | "emerald" | "amber" | "rose" | "violet";
};

const TONE: Record<StripCard["tone"], { bg: string; ring: string; text: string; icon: string }> = {
  warm:    { bg: "bg-amber-50/70",    ring: "ring-amber-200/60",    text: "text-amber-900",    icon: "text-amber-600" },
  sky:     { bg: "bg-sky-50/70",      ring: "ring-sky-200/60",      text: "text-sky-900",      icon: "text-sky-600" },
  emerald: { bg: "bg-emerald-50/70",  ring: "ring-emerald-200/60",  text: "text-emerald-900",  icon: "text-emerald-600" },
  amber:   { bg: "bg-orange-50/70",   ring: "ring-orange-200/60",   text: "text-orange-900",   icon: "text-orange-600" },
  rose:    { bg: "bg-rose-50/70",     ring: "ring-rose-200/60",     text: "text-rose-900",     icon: "text-rose-600" },
  violet:  { bg: "bg-indigo-50/70",   ring: "ring-indigo-200/60",   text: "text-indigo-900",   icon: "text-indigo-600" },
};

export function IntelligenceStrip({
  metrics,
  daysToExam,
  weeklyImprovement,
}: {
  metrics: MockDashboardMetrics;
  daysToExam: number | null;
  weeklyImprovement: number;
}) {
  const cards: StripCard[] = [
    { icon: <Flame className="size-4" />,    label: "Current streak",     value: `${metrics.streakDays}d`,             hint: metrics.streakDays >= 3 ? "Keep it alive" : "Attempt today", tone: "amber" },
    { icon: <Zap className="size-4" />,      label: "Readiness",          value: `${metrics.readiness}%`,              hint: metrics.readiness >= 55 ? "On track" : "Build the base",     tone: "violet" },
    { icon: <Gauge className="size-4" />,    label: "Est. percentile",    value: metrics.percentileEstimate,           hint: `Best ${metrics.bestPercentile}`,                           tone: "sky" },
    { icon: <Calendar className="size-4" />, label: "Days to exam",       value: daysToExam == null ? "—" : daysToExam, hint: daysToExam == null ? "Set target date" : daysToExam <= 30 ? "Sprint week" : "Plan phase", tone: "rose" },
    { icon: weeklyImprovement >= 0 ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />,
      label: "Weekly improvement", value: `${weeklyImprovement > 0 ? "+" : ""}${weeklyImprovement}%`,
      hint: "vs last 7 days", tone: weeklyImprovement >= 0 ? "emerald" : "rose" },
  ];

  return (
    <section aria-label="Learning intelligence" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {cards.map((c) => {
        const t = TONE[c.tone];
        return (
          <div
            key={c.label}
            className={cn(
              "rounded-2xl p-4 ring-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)]",
              "transition-shadow hover:shadow-[0_8px_24px_rgba(15,23,42,0.06)]",
              t.bg, t.ring,
            )}
          >
            <div className={cn("inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest", t.icon)}>
              {c.icon} <span className={t.text}>{c.label}</span>
            </div>
            <div className={cn("mt-2 font-heading text-2xl font-semibold tabular-nums", t.text)}>{c.value}</div>
            {c.hint && <div className="mt-0.5 text-[11px] text-muted-foreground">{c.hint}</div>}
          </div>
        );
      })}
    </section>
  );
}

/* =================================================================== */
/*  2. Continue Mock (premium)                                         */
/* =================================================================== */

export function ContinueMockPremium({
  metrics,
  onContinue,
  onQuickReview,
  onCreate,
}: {
  metrics: MockDashboardMetrics;
  onContinue: () => void;
  onQuickReview: () => void;
  onCreate: () => void;
}) {
  const { continueAttempt: att, continueTest: test } = metrics;

  if (!att || !test) {
    return (
      <SectionShell title="Continue where you left off" icon={<Play className="size-4" />}>
        <div className="flex flex-col items-center text-center py-8">
          <div className="size-14 grid place-items-center rounded-2xl bg-indigo-50 text-indigo-500 mb-3">
            <Sparkles className="size-6" aria-hidden />
          </div>
          <div className="font-heading font-semibold">Nothing in progress</div>
          <p className="text-sm text-muted-foreground mt-1 max-w-sm">
            Start a mock and Anusandhan will hold your place — right down to the last question and topic.
          </p>
          <button
            onClick={onCreate}
            className={cn("mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-500 text-white font-semibold hover:bg-indigo-400 transition", MOTION.fast)}
          >
            <Wand2 className="size-4" aria-hidden /> Generate a mock
          </button>
        </div>
      </SectionShell>
    );
  }

  const total = test.questions.length;
  const answered = Object.values(att.answers).filter((a) => a.selected !== undefined || !!a.text).length;
  const remaining = Math.max(0, total - answered);
  const pct = total ? Math.round((answered / total) * 100) : 0;
  const totalSec = test.durationMinutes * 60;
  const timeLeftSec = Math.max(0, totalSec - att.durationUsedSec);
  const timeLeft = `${Math.floor(timeLeftSec / 60)}m ${timeLeftSec % 60}s`;

  const lastIndex = Math.min(att.currentIndex, total - 1);
  const lastQ = test.questions[lastIndex];
  const lastTopic = lastQ?.topic || lastQ?.chapter || lastQ?.subject || "—";
  const lastPrompt = lastQ?.prompt.slice(0, 120) + (lastQ && lastQ.prompt.length > 120 ? "…" : "");

  return (
    <SectionShell title="Continue where you left off" icon={<Play className="size-4 text-emerald-600" />}>
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-heading text-lg font-semibold truncate">{test.title}</div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {test.exam.toUpperCase()} · {test.mode} · {total} questions
            </div>
          </div>
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-200/60 rounded-full px-2 py-0.5">
            In progress
          </span>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-foreground tabular-nums">{answered} / {total}</span>
            <span className="text-muted-foreground tabular-nums">{pct}% complete</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400 motion-safe:transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <MiniStat icon={<CheckCircle2 className="size-3.5" />} label="Done"       value={answered} tone="emerald" />
          <MiniStat icon={<Circle className="size-3.5" />}       label="Remaining" value={remaining} tone="slate" />
          <MiniStat icon={<Timer className="size-3.5" />}        label="Time left" value={timeLeft} tone="sky" />
        </div>

        {lastQ && (
          <div className="rounded-2xl bg-amber-50/60 border border-amber-200/60 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-widest text-amber-800 flex items-center gap-1.5">
              <BookOpen className="size-3.5" aria-hidden /> Last answered · {lastTopic}
            </div>
            <p className="mt-1 text-sm text-amber-950/90 leading-snug">Q{lastIndex + 1}. {lastPrompt}</p>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            onClick={onContinue}
            className={cn("inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-white font-semibold hover:bg-emerald-400 shadow-lg shadow-emerald-500/20 transition", MOTION.fast)}
          >
            <Play className="size-4" aria-hidden /> Resume test
          </button>
          <button
            onClick={onQuickReview}
            className={cn("inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-border text-foreground font-semibold hover:bg-slate-50 transition", MOTION.fast)}
          >
            <RotateCcw className="size-4" aria-hidden /> Quick review
          </button>
        </div>
      </div>
    </SectionShell>
  );
}

function MiniStat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: React.ReactNode; tone: "emerald" | "slate" | "sky" }) {
  const map = {
    emerald: "text-emerald-700 bg-emerald-50/70 border-emerald-200/60",
    slate:   "text-slate-700 bg-slate-50 border-slate-200/60",
    sky:     "text-sky-700 bg-sky-50/70 border-sky-200/60",
  } as const;
  return (
    <div className={cn("rounded-xl border px-3 py-2", map[tone])}>
      <div className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-widest opacity-80">
        {icon} {label}
      </div>
      <div className="mt-0.5 text-base font-semibold tabular-nums">{value}</div>
    </div>
  );
}

/* =================================================================== */
/*  3. Today's Mission                                                 */
/* =================================================================== */

type Mission = { id: string; icon: React.ReactNode; title: string; hint: string; progress: number; target: number; unit: string };

export function TodaysMission({
  metrics,
  onCreate,
  onContinue,
}: {
  metrics: MockDashboardMetrics;
  onCreate: () => void;
  onContinue: () => void;
}) {
  const missions = useMemo<Mission[]>(() => {
    const todayIso = new Date().toDateString();
    const solvedToday = metrics.submittedAttempts
      .filter((a) => new Date(a.submittedAt || a.startedAt).toDateString() === todayIso)
      .reduce((s, a) => s + (a.correct || 0) + (a.wrong || 0), 0);
    const list: Mission[] = [
      { id: "solve",  icon: <Target className="size-4" />, title: "Solve 20 questions",       hint: "Steady daily volume",       progress: Math.min(20, solvedToday), target: 20, unit: "Q" },
      { id: "speed",  icon: <Timer className="size-4" />,  title: "Improve pace by 5%",       hint: `Now ${metrics.avgSecPerQuestion || "—"}s / Q`, progress: Math.max(0, Math.min(5, -metrics.trendDelta)), target: 5, unit: "%" },
      { id: "weak",   icon: <Brain className="size-4" />,  title: metrics.weakSubjects[0] ? `Revise ${metrics.weakSubjects[0].key}` : "Set a weak-area", hint: metrics.weakSubjects[0] ? `Accuracy ${Math.round(metrics.weakSubjects[0].accuracy)}%` : "After 3 mocks", progress: metrics.weakSubjects[0] ? Math.round(metrics.weakSubjects[0].accuracy) : 0, target: 100, unit: "%" },
      { id: "finish", icon: <CheckCircle2 className="size-4" />, title: metrics.continueAttempt ? "Finish unfinished mock" : "Ship a fresh mock", hint: metrics.continueAttempt ? "Pick up where you left off" : "Baseline your day", progress: metrics.continueAttempt ? 1 : 0, target: 1, unit: "" },
    ];
    return list;
  }, [metrics]);

  return (
    <SectionShell title="Today's mission" icon={<Sparkles className="size-4 text-amber-500" />} subtle="Small wins compound">
      <ul className="grid gap-3 sm:grid-cols-2">
        {missions.map((m) => {
          const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
          const done = pct >= 100;
          return (
            <li
              key={m.id}
              className={cn(
                "rounded-2xl p-4 border transition-shadow hover:shadow-[0_8px_24px_rgba(15,23,42,0.06)]",
                done ? "bg-emerald-50/60 border-emerald-200/60" : "bg-white border-border/70",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2 min-w-0">
                  <div className={cn("size-8 shrink-0 grid place-items-center rounded-xl", done ? "bg-emerald-500 text-white" : "bg-amber-50 text-amber-700")}>
                    {done ? <CheckCircle2 className="size-4" /> : m.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{m.title}</div>
                    <div className="text-[11px] text-muted-foreground">{m.hint}</div>
                  </div>
                </div>
                <div className="text-[11px] font-semibold tabular-nums text-muted-foreground shrink-0">
                  {m.progress}/{m.target}{m.unit}
                </div>
              </div>
              <div className="mt-3 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div className={cn("h-full rounded-full motion-safe:transition-all", done ? "bg-emerald-500" : "bg-gradient-to-r from-amber-400 to-orange-400")} style={{ width: `${pct}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={onContinue} className={cn("text-xs font-semibold px-3 py-1.5 rounded-full bg-slate-900 text-white hover:bg-slate-800 transition", MOTION.fast)}>Continue</button>
        <button onClick={onCreate}   className={cn("text-xs font-semibold px-3 py-1.5 rounded-full bg-white border border-border hover:bg-slate-50 transition", MOTION.fast)}>Generate mock</button>
      </div>
    </SectionShell>
  );
}

/* =================================================================== */
/*  4. Recommended Tests                                               */
/* =================================================================== */

type RecCard = {
  id: string;
  kind: "weak" | "pyq" | "speed" | "adaptive" | "simulation";
  title: string;
  reason: string;
  improvement: string;
  duration: string;
  difficulty: "Easy" | "Medium" | "Hard" | "Mixed";
  questions: number;
  action: "create" | "pyq";
};

export function RecommendedTests({
  metrics,
  onCreate,
  onPyq,
}: {
  metrics: MockDashboardMetrics;
  onCreate: () => void;
  onPyq: () => void;
}) {
  const cards = useMemo<RecCard[]>(() => {
    const weakest = metrics.weakSubjects[0];
    return [
      {
        id: "weak",
        kind: "weak",
        title: weakest ? `Weak area · ${weakest.key}` : "Weak area drill",
        reason: weakest
          ? `Your accuracy here is ${Math.round(weakest.accuracy)}%. A tight drill lifts it fastest.`
          : "Unlocks after 3 mocks — we pick your softest topic.",
        improvement: "+6% accuracy",
        duration: "20 min",
        difficulty: "Medium",
        questions: 20,
        action: "create",
      },
      {
        id: "pyq",
        kind: "pyq",
        title: "PYQ revision paper",
        reason: "Real past questions from your exam. Best signal of exam readiness.",
        improvement: "+4% percentile",
        duration: "45 min",
        difficulty: "Mixed",
        questions: 30,
        action: "pyq",
      },
      {
        id: "speed",
        kind: "speed",
        title: "Speed booster",
        reason: metrics.avgSecPerQuestion
          ? `You spend ~${metrics.avgSecPerQuestion}s/Q. Sprint set tightens pace.`
          : "Race-pace set with a strict per-question clock.",
        improvement: "−8s / question",
        duration: "15 min",
        difficulty: "Easy",
        questions: 25,
        action: "create",
      },
      {
        id: "adaptive",
        kind: "adaptive",
        title: "Adaptive challenge",
        reason: "Difficulty adjusts each question to your live accuracy.",
        improvement: "Confidence +1 band",
        duration: "30 min",
        difficulty: "Hard",
        questions: 20,
        action: "create",
      },
      {
        id: "sim",
        kind: "simulation",
        title: "Full exam simulation",
        reason: "Full-length paper under real exam conditions — timer, marking, sections.",
        improvement: "Benchmark percentile",
        duration: "3 hr",
        difficulty: "Hard",
        questions: 90,
        action: "create",
      },
    ];
  }, [metrics]);

  const kindStyles: Record<RecCard["kind"], { chip: string; accent: string; icon: React.ReactNode }> = {
    weak:       { chip: "bg-rose-50 text-rose-700 border-rose-200/60",       accent: "from-rose-100/60 to-transparent",     icon: <Target className="size-4" /> },
    pyq:        { chip: "bg-amber-50 text-amber-800 border-amber-200/60",    accent: "from-amber-100/60 to-transparent",    icon: <BookOpen className="size-4" /> },
    speed:      { chip: "bg-sky-50 text-sky-700 border-sky-200/60",          accent: "from-sky-100/60 to-transparent",      icon: <Timer className="size-4" /> },
    adaptive:   { chip: "bg-indigo-50 text-indigo-700 border-indigo-200/60", accent: "from-indigo-100/60 to-transparent",   icon: <Zap className="size-4" /> },
    simulation: { chip: "bg-emerald-50 text-emerald-700 border-emerald-200/60", accent: "from-emerald-100/60 to-transparent", icon: <Trophy className="size-4" /> },
  };

  return (
    <SectionShell title="Recommended for you" icon={<Sparkles className="size-4 text-indigo-500" />} subtle="Tuned to your recent mocks">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => {
          const s = kindStyles[c.kind];
          return (
            <button
              key={c.id}
              onClick={() => (c.action === "pyq" ? onPyq() : onCreate())}
              className={cn(
                "relative text-left rounded-2xl border border-border/70 bg-white p-5 overflow-hidden group",
                "transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_40px_rgba(15,23,42,0.08)] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400",
                MOTION.base,
              )}
            >
              <div aria-hidden className={cn("pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-gradient-to-br blur-2xl opacity-70", s.accent)} />
              <div className="relative flex items-start justify-between gap-3">
                <div className={cn("size-9 grid place-items-center rounded-xl border", s.chip)}>{s.icon}</div>
                <span className={cn("text-[10px] font-semibold uppercase tracking-widest border rounded-full px-2 py-0.5", s.chip)}>{c.difficulty}</span>
              </div>
              <div className="relative mt-3 font-heading font-semibold text-[15px] leading-snug">{c.title}</div>
              <p className="relative text-xs text-muted-foreground mt-1 leading-relaxed">{c.reason}</p>
              <dl className="relative mt-3 grid grid-cols-3 gap-2 text-[11px]">
                <MetaCell k="Boost"    v={c.improvement} />
                <MetaCell k="Duration" v={c.duration} />
                <MetaCell k="Qs"       v={c.questions} />
              </dl>
              <div className="relative mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 group-hover:gap-2 transition-all">
                Start now <ArrowRight className="size-3.5" aria-hidden />
              </div>
            </button>
          );
        })}
      </div>
    </SectionShell>
  );
}

function MetaCell({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="rounded-lg bg-slate-50 border border-slate-100 px-2 py-1.5">
      <div className="text-[9px] uppercase tracking-widest text-muted-foreground">{k}</div>
      <div className="font-semibold text-slate-800 tabular-nums">{v}</div>
    </div>
  );
}

/* =================================================================== */
/*  5. Performance Snapshot                                            */
/* =================================================================== */

export function PerformanceSnapshot({ metrics }: { metrics: MockDashboardMetrics }) {
  const derived = useMemo(() => {
    const sub = metrics.submittedAttempts;
    const solved = sub.reduce((s, a) => s + (a.correct || 0) + (a.wrong || 0), 0);
    const negative = sub.reduce((s, a) => s + (a.negative || 0), 0);
    let totalQs = 0, attempted = 0, confSum = 0, confCount = 0;
    for (const a of sub) {
      totalQs += Object.keys(a.answers).length || 0;
      for (const ans of Object.values(a.answers)) {
        if (ans.selected !== undefined || !!ans.text) attempted += 1;
        if (ans.confidence) {
          confCount += 1;
          confSum += ans.confidence === "high" ? 100 : ans.confidence === "med" ? 60 : 30;
        }
      }
    }
    const attemptRate = totalQs ? Math.round((attempted / totalQs) * 100) : 0;
    const confidence = confCount ? Math.round(confSum / confCount) : 0;
    // week-over-week
    const now = Date.now(); const w = 7 * 86_400_000;
    const thisWeek = sub.filter((a) => (a.submittedAt || a.startedAt) >= now - w);
    const lastWeek = sub.filter((a) => (a.submittedAt || a.startedAt) < now - w && (a.submittedAt || a.startedAt) >= now - 2 * w);
    const avg = (xs: MockAttempt[], k: (a: MockAttempt) => number) => xs.length ? xs.reduce((s, x) => s + k(x), 0) / xs.length : 0;
    const accDelta = Math.round(avg(thisWeek, (a) => a.accuracy || 0) - avg(lastWeek, (a) => a.accuracy || 0));
    return { solved, negative, attemptRate, confidence, accDelta };
  }, [metrics]);

  const cards = [
    { icon: <Target className="size-4" />,      label: "Accuracy",       value: `${metrics.avgAccuracy}%`, delta: derived.accDelta, tone: "emerald" as const },
    { icon: <Timer className="size-4" />,       label: "Avg time / Q",   value: metrics.avgSecPerQuestion ? `${metrics.avgSecPerQuestion}s` : "—", tone: "sky" as const },
    { icon: <CheckCircle2 className="size-4"/>, label: "Questions solved", value: derived.solved, tone: "violet" as const },
    { icon: <TrendingDown className="size-4"/>, label: "Negative marks", value: `-${Math.round(derived.negative)}`, tone: "rose" as const },
    { icon: <Brain className="size-4" />,       label: "Confidence",     value: derived.confidence ? `${derived.confidence}%` : "—", tone: "amber" as const },
    { icon: <Play className="size-4" />,        label: "Attempt rate",   value: `${derived.attemptRate}%`, tone: "warm" as const },
  ];

  const toneMap: Record<string, string> = {
    emerald: "bg-emerald-50/70 ring-emerald-200/50 text-emerald-900",
    sky:     "bg-sky-50/70 ring-sky-200/50 text-sky-900",
    violet:  "bg-indigo-50/70 ring-indigo-200/50 text-indigo-900",
    rose:    "bg-rose-50/70 ring-rose-200/50 text-rose-900",
    amber:   "bg-amber-50/70 ring-amber-200/50 text-amber-900",
    warm:    "bg-orange-50/70 ring-orange-200/50 text-orange-900",
  };

  return (
    <SectionShell title="Performance snapshot" icon={<Gauge className="size-4 text-sky-500" />} subtle="This week vs last">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {cards.map((c) => (
          <div key={c.label} className={cn("rounded-2xl p-3.5 ring-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)]", toneMap[c.tone])}>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest opacity-80">
              {c.icon} {c.label}
            </div>
            <div className="mt-1.5 font-heading text-xl font-semibold tabular-nums">{c.value}</div>
            {typeof c.delta === "number" && c.delta !== 0 && (
              <div className={cn("mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold", c.delta > 0 ? "text-emerald-700" : "text-rose-700")}>
                {c.delta > 0 ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
                {c.delta > 0 ? "+" : ""}{c.delta}% vs last week
              </div>
            )}
          </div>
        ))}
      </div>
    </SectionShell>
  );
}

/* =================================================================== */
/*  6. Readiness Card (premium)                                        */
/* =================================================================== */

export function ReadinessPremium({
  metrics,
  weeklyImprovement,
}: {
  metrics: MockDashboardMetrics;
  weeklyImprovement: number;
}) {
  const value = metrics.readiness;
  const r = 52;
  const c = 2 * Math.PI * r;
  const off = c - (value / 100) * c;
  const label =
    value >= 80 ? "Exam-ready" :
    value >= 55 ? "Building momentum" :
    value >= 25 ? "Warming up" : "Just starting";
  const confidence =
    value >= 80 ? "High" : value >= 55 ? "Medium" : "Building";

  // Tiny trend graph from last 6 attempts
  const trend = metrics.submittedAttempts.slice(0, 6).slice().reverse().map((a) => a.accuracy || 0);
  const trendPath = useMemo(() => sparklinePath(trend, 120, 32), [trend]);

  return (
    <SectionShell title="Exam readiness" icon={<Zap className="size-4 text-indigo-500" />}>
      <div className="grid gap-5 sm:grid-cols-[auto_1fr]">
        <div className="relative shrink-0 mx-auto sm:mx-0">
          <svg width="140" height="140" viewBox="0 0 140 140" aria-hidden>
            <circle cx="70" cy="70" r={r} strokeWidth="12" className="fill-none stroke-slate-100" />
            <circle
              cx="70" cy="70" r={r} strokeWidth="12" strokeLinecap="round"
              className="fill-none stroke-indigo-500 motion-safe:transition-[stroke-dashoffset] motion-safe:duration-700"
              style={{
                strokeDasharray: c, strokeDashoffset: off,
                transform: "rotate(-90deg)", transformOrigin: "70px 70px",
              }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="text-3xl font-heading font-semibold tabular-nums">{value}</div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">/ 100</div>
          </div>
        </div>

        <div className="min-w-0 space-y-3">
          <div>
            <div className="font-heading text-lg font-semibold">{label}</div>
            <div className="text-xs text-muted-foreground">Confidence · <span className="font-semibold text-foreground">{confidence}</span> · Est. percentile <span className="font-semibold text-foreground tabular-nums">{metrics.percentileEstimate}</span></div>
          </div>

          <div className={cn("inline-flex items-center gap-1 text-xs font-semibold", weeklyImprovement >= 0 ? "text-emerald-700" : "text-rose-700")}>
            {weeklyImprovement >= 0 ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
            {weeklyImprovement > 0 ? "+" : ""}{weeklyImprovement}% since last week
          </div>

          <div>
            <svg viewBox="0 0 120 32" width="140" height="34" className="text-indigo-500" aria-hidden>
              <path d={trendPath} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Last 6 mocks</div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <MiniList title="Strengths" tone="emerald" items={metrics.strongSubjects.map((s) => `${s.key} · ${Math.round(s.accuracy)}%`)} empty="Keep attempting to surface strengths" />
            <MiniList title="Weaknesses" tone="rose" items={metrics.weakSubjects.map((s) => `${s.key} · ${Math.round(s.accuracy)}%`)} empty="No weak spots yet" />
          </div>
        </div>
      </div>
    </SectionShell>
  );
}

function MiniList({ title, tone, items, empty }: { title: string; tone: "emerald" | "rose"; items: string[]; empty: string }) {
  const t = tone === "emerald" ? "bg-emerald-50/60 border-emerald-200/60 text-emerald-900" : "bg-rose-50/60 border-rose-200/60 text-rose-900";
  return (
    <div className={cn("rounded-xl border p-2.5", t)}>
      <div className="text-[10px] font-semibold uppercase tracking-widest opacity-80">{title}</div>
      {items.length ? (
        <ul className="mt-1 space-y-0.5">
          {items.slice(0, 2).map((x) => (<li key={x} className="truncate text-xs font-medium">{x}</li>))}
        </ul>
      ) : (
        <div className="mt-1 text-[11px] opacity-70">{empty}</div>
      )}
    </div>
  );
}

function sparklinePath(values: number[], w: number, h: number): string {
  if (!values.length) return `M0 ${h / 2} L${w} ${h / 2}`;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = Math.max(1, max - min);
  const step = values.length > 1 ? w / (values.length - 1) : 0;
  return values.map((v, i) => {
    const x = i * step;
    const y = h - ((v - min) / range) * (h - 4) - 2;
    return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(" ");
}

/* =================================================================== */
/*  7. Subject Mastery                                                 */
/* =================================================================== */

export function SubjectMastery({ metrics, onOpen }: { metrics: MockDashboardMetrics; onOpen: () => void }) {
  const subjects = useMemo(() => {
    const map = new Map<string, { total: number; correct: number }>();
    for (const a of metrics.submittedAttempts) {
      const accFrac = (a.accuracy || 0) / 100;
      const t = metrics.recentTests.find((x) => x.id === a.testId);
      if (!t) continue;
      for (const q of t.questions) {
        const k = q.subject || "General";
        const m = map.get(k) || { total: 0, correct: 0 };
        m.total += 1;
        m.correct += accFrac;
        map.set(k, m);
      }
    }
    return [...map.entries()]
      .map(([k, v]) => ({ subject: k, accuracy: v.total ? Math.round((v.correct / v.total) * 100) : 0, total: v.total }))
      .sort((a, b) => b.accuracy - a.accuracy);
  }, [metrics]);

  if (!subjects.length) return null;

  return (
    <SectionShell title="Subject mastery" icon={<GraduationCap className="size-4 text-emerald-500" />} action={{ label: "Open analytics", onClick: onOpen }}>
      <ul className="space-y-3">
        {subjects.map((s) => (
          <li key={s.subject} className="group">
            <div className="flex items-center justify-between text-sm mb-1.5">
              <span className="font-medium truncate">{s.subject}</span>
              <span className="text-xs text-muted-foreground tabular-nums">{s.accuracy}% <span className="opacity-60">· {s.total} Qs</span></span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={cn("h-full rounded-full motion-safe:transition-all",
                  s.accuracy >= 75 ? "bg-gradient-to-r from-emerald-500 to-emerald-400" :
                  s.accuracy >= 50 ? "bg-gradient-to-r from-amber-400 to-orange-400" :
                                     "bg-gradient-to-r from-rose-500 to-rose-400")}
                style={{ width: `${s.accuracy}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}

/* =================================================================== */
/*  8. Question Type Mastery                                           */
/* =================================================================== */

export function QuestionTypeMastery({ metrics }: { metrics: MockDashboardMetrics }) {
  const stats = useMemo(() => {
    const map = new Map<string, { total: number; correct: number }>();
    for (const a of metrics.submittedAttempts) {
      const accFrac = (a.accuracy || 0) / 100;
      const t = metrics.recentTests.find((x) => x.id === a.testId);
      if (!t) continue;
      for (const q of t.questions) {
        const meta = QTYPE_META[q.type];
        const k = meta?.short || q.type;
        const m = map.get(k) || { total: 0, correct: 0 };
        m.total += 1;
        m.correct += accFrac;
        map.set(k, m);
      }
    }
    return [...map.entries()]
      .map(([k, v]) => ({ label: k, accuracy: v.total ? Math.round((v.correct / v.total) * 100) : 0, total: v.total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [metrics]);

  if (!stats.length) return null;

  return (
    <SectionShell title="Question type mastery" icon={<HelpCircle className="size-4 text-violet-500" />}>
      <div className="grid gap-3 sm:grid-cols-2">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-border/70 bg-white p-3.5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold">{s.label}</span>
              <span className="text-xs text-muted-foreground tabular-nums">{s.accuracy}%</span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-400" style={{ width: `${s.accuracy}%` }} />
            </div>
            <div className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">{s.total} attempted</div>
          </div>
        ))}
      </div>
    </SectionShell>
  );
}

/* =================================================================== */
/*  9. Mock Timeline                                                   */
/* =================================================================== */

export function MockTimeline({ metrics, daysToExam }: { metrics: MockDashboardMetrics; daysToExam: number | null }) {
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86400000).toDateString();
  const yestAttempt = metrics.submittedAttempts.find((a) => new Date(a.submittedAt || a.startedAt).toDateString() === yesterday);
  const todayAttempt = metrics.submittedAttempts.find((a) => new Date(a.submittedAt || a.startedAt).toDateString() === today);
  const pending = metrics.recommendations[0];

  const rows = [
    { when: "Yesterday", title: yestAttempt ? `Scored ${yestAttempt.accuracy}%` : "Rest day", desc: yestAttempt ? `${yestAttempt.correct} correct · ${yestAttempt.wrong} wrong` : "No mock recorded — pick it back up today", tone: yestAttempt ? "emerald" : "slate" as const },
    { when: "Today",     title: todayAttempt ? `Today's score · ${todayAttempt.accuracy}%` : (metrics.continueAttempt ? "Finish the unfinished mock" : "Attempt today's mock"), desc: todayAttempt ? `${todayAttempt.score}/${todayAttempt.maxScore} marks` : "Even 20 questions keeps the streak", tone: todayAttempt ? "emerald" : "amber" as const },
    { when: "Next",      title: pending ? pending.title : "Adaptive challenge", desc: pending ? pending.reason : "We'll pick a target after a couple of mocks", tone: "violet" as const },
    { when: "Tomorrow",  title: daysToExam != null ? `${Math.max(0, daysToExam - 1)} days to exam` : "Plan tomorrow", desc: daysToExam != null && daysToExam <= 7 ? "Focus block: PYQ + weak areas" : "Fresh subject slot open", tone: "sky" as const },
  ];

  const toneDot: Record<string, string> = {
    emerald: "bg-emerald-500", amber: "bg-amber-500", violet: "bg-indigo-500", sky: "bg-sky-500", slate: "bg-slate-400",
  };

  return (
    <SectionShell title="Mock timeline" icon={<Calendar className="size-4 text-sky-500" />}>
      <ol className="relative border-l-2 border-slate-100 pl-6 space-y-4">
        {rows.map((r) => (
          <li key={r.when} className="relative">
            <span className={cn("absolute -left-[29px] top-1.5 size-3 rounded-full ring-4 ring-white", toneDot[r.tone])} />
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold">{r.when}</div>
            <div className="font-semibold text-sm mt-0.5">{r.title}</div>
            <div className="text-xs text-muted-foreground">{r.desc}</div>
          </li>
        ))}
      </ol>
    </SectionShell>
  );
}

/* =================================================================== */
/*  10. Achievements                                                   */
/* =================================================================== */

export function Achievements({ metrics }: { metrics: MockDashboardMetrics }) {
  const total = metrics.submittedAttempts.reduce((s, a) => s + (a.correct || 0) + (a.wrong || 0), 0);
  const perfect = metrics.submittedAttempts.some((a) => (a.accuracy || 0) >= 95);
  const speed = metrics.avgSecPerQuestion > 0 && metrics.avgSecPerQuestion <= 45;
  const pyqCount = metrics.recentTests.filter((t) => /pyq/i.test(t.title) || /pyq/i.test(t.source)).length;
  const badges = [
    { icon: <Flame className="size-4"/>,  label: "7-day streak",     unlocked: metrics.streakDays >= 7 },
    { icon: <Trophy className="size-4"/>, label: "Perfect accuracy", unlocked: perfect },
    { icon: <Star className="size-4"/>,   label: "1000 questions",   unlocked: total >= 1000 },
    { icon: <BookOpen className="size-4"/>, label: "PYQ master",      unlocked: pyqCount >= 3 },
    { icon: <Rocket className="size-4"/>, label: "Speed demon",      unlocked: speed },
    { icon: <Shield className="size-4"/>, label: "Consistency king", unlocked: metrics.streakDays >= 30 },
    { icon: <Medal className="size-4"/>,  label: "First mock",       unlocked: metrics.totalAttempts >= 1 },
    { icon: <Crown className="size-4"/>,  label: "Top 5% ready",     unlocked: metrics.readiness >= 90 },
  ];
  return (
    <SectionShell title="Achievements" icon={<Award className="size-4 text-amber-500" />}>
      <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {badges.map((b) => (
          <li
            key={b.label}
            className={cn(
              "flex flex-col items-center text-center rounded-2xl border p-3 transition",
              b.unlocked
                ? "bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200/60 shadow-[0_1px_2px_rgba(217,119,6,0.15)]"
                : "bg-slate-50/60 border-slate-100 opacity-60 grayscale",
            )}
          >
            <div className={cn("size-10 grid place-items-center rounded-full mb-2", b.unlocked ? "bg-amber-500 text-white" : "bg-slate-200 text-slate-500")}>
              {b.icon}
            </div>
            <div className="text-xs font-semibold leading-tight">{b.label}</div>
            <div className={cn("text-[10px] mt-0.5 uppercase tracking-widest", b.unlocked ? "text-amber-700" : "text-slate-400")}>
              {b.unlocked ? "Unlocked" : "Locked"}
            </div>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}

/* =================================================================== */
/*  11. Recent Tests                                                   */
/* =================================================================== */

export function RecentTestsCards({
  metrics,
  onReview,
  onRetry,
}: {
  metrics: MockDashboardMetrics;
  onReview: (a: MockAttempt) => void;
  onRetry: (t: MockTest) => void;
}) {
  const items = metrics.recentAttempts.slice(0, 4);
  if (!items.length) return null;
  return (
    <SectionShell title="Recent tests" icon={<Trophy className="size-4 text-emerald-500" />}>
      <div className="grid gap-3 md:grid-cols-2">
        {items.map((a, i) => {
          const t = metrics.recentTests.find((x) => x.id === a.testId);
          const prev = items[i + 1];
          const delta = prev ? (a.accuracy || 0) - (prev.accuracy || 0) : 0;
          const rank = a.accuracy ? Math.max(1, Math.round(100 - a.accuracy * 0.95)) : null;
          const totalTime = a.durationUsedSec;
          return (
            <div key={a.id} className="rounded-2xl border border-border/70 bg-white p-4 hover:shadow-[0_10px_30px_rgba(15,23,42,0.06)] transition-shadow">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold truncate">{t?.title || "Mock test"}</div>
                  <div className="text-[11px] text-muted-foreground uppercase tracking-widest">
                    {new Date(a.submittedAt || a.startedAt).toLocaleDateString()}
                  </div>
                </div>
                <div className={cn("text-[11px] font-semibold px-2 py-0.5 rounded-full border tabular-nums",
                  delta > 0 ? "bg-emerald-50 border-emerald-200/60 text-emerald-700" :
                  delta < 0 ? "bg-rose-50 border-rose-200/60 text-rose-700" :
                              "bg-slate-50 border-slate-200/60 text-slate-600")}>
                  {delta > 0 ? "+" : ""}{delta}%
                </div>
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                <MiniStat2 label="Score"    value={`${a.score ?? 0}/${a.maxScore ?? 0}`} />
                <MiniStat2 label="Accuracy" value={`${a.accuracy ?? 0}%`} />
                <MiniStat2 label="Time"     value={`${Math.round(totalTime / 60)}m`} />
                <MiniStat2 label="Rank"     value={rank ? `#${rank}` : "—"} />
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => onReview(a)}
                  className={cn("flex-1 text-xs font-semibold rounded-xl bg-slate-900 text-white py-2 hover:bg-slate-800 transition", MOTION.fast)}
                >Review</button>
                {t && (
                  <button
                    onClick={() => onRetry(t)}
                    className={cn("flex-1 text-xs font-semibold rounded-xl bg-white border border-border py-2 hover:bg-slate-50 transition", MOTION.fast)}
                  >Retry</button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </SectionShell>
  );
}

function MiniStat2({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg bg-slate-50 border border-slate-100 px-2 py-1.5">
      <div className="text-[9px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="text-sm font-semibold tabular-nums">{value}</div>
    </div>
  );
}

/* =================================================================== */
/*  12. Mock Library Preview                                           */
/* =================================================================== */

const LIBRARY_TILES = [
  { id: "ssc",      label: "SSC",     icon: "📋", mocks: 42, adaptive: true,  color: "from-sky-100 to-white",     text: "text-sky-800" },
  { id: "upsc",     label: "UPSC",    icon: "🏛", mocks: 68, adaptive: true,  color: "from-rose-100 to-white",    text: "text-rose-800" },
  { id: "rpsc",     label: "RPSC",    icon: "🏛", mocks: 24, adaptive: false, color: "from-amber-100 to-white",   text: "text-amber-800" },
  { id: "gate",     label: "GATE",    icon: "⚙️", mocks: 36, adaptive: true,  color: "from-indigo-100 to-white",  text: "text-indigo-800" },
  { id: "neet",     label: "NEET",    icon: "🩺", mocks: 55, adaptive: true,  color: "from-emerald-100 to-white", text: "text-emerald-800" },
  { id: "jee",      label: "JEE",     icon: "🧪", mocks: 62, adaptive: true,  color: "from-orange-100 to-white",  text: "text-orange-800" },
  { id: "bank",     label: "Bank",    icon: "🏦", mocks: 40, adaptive: true,  color: "from-cyan-100 to-white",    text: "text-cyan-800" },
  { id: "railway",  label: "Railway", icon: "🚆", mocks: 28, adaptive: false, color: "from-slate-100 to-white",   text: "text-slate-700" },
];

export function MockLibraryPreview({
  metrics,
  onLibrary,
}: {
  metrics: MockDashboardMetrics;
  onLibrary: () => void;
}) {
  // Best-effort completion % from user's tests per exam
  const doneByExam = new Map<string, number>();
  for (const t of metrics.recentTests) doneByExam.set(t.exam, (doneByExam.get(t.exam) || 0) + 1);

  return (
    <SectionShell title="Mock library" icon={<BookOpen className="size-4 text-indigo-500" />} action={{ label: "Open library", onClick: onLibrary }}>
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {LIBRARY_TILES.map((tile) => {
          const done = doneByExam.get(tile.id) || 0;
          const pct = Math.min(100, Math.round((done / tile.mocks) * 100));
          const _tpl = EXAM_TEMPLATES.find((x) => x.id === tile.id);
          return (
            <li key={tile.id}>
              <button
                onClick={onLibrary}
                className={cn(
                  "w-full text-left rounded-2xl border border-border/70 bg-gradient-to-br p-4 transition-all hover:-translate-y-0.5 hover:shadow-[0_10px_30px_rgba(15,23,42,0.06)] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400",
                  tile.color, MOTION.base,
                )}
              >
                <div className="flex items-start justify-between">
                  <div className="text-2xl leading-none">{tile.icon}</div>
                  {tile.adaptive && (
                    <span className="text-[10px] font-semibold uppercase tracking-widest px-2 py-0.5 rounded-full bg-white/80 border border-white text-slate-700">
                      Adaptive
                    </span>
                  )}
                </div>
                <div className={cn("mt-3 font-heading font-semibold", tile.text)}>{tile.label}</div>
                <div className="text-[11px] text-muted-foreground">{tile.mocks} mocks available</div>
                <div className="mt-2 h-1.5 rounded-full bg-white/80 overflow-hidden">
                  <div className="h-full rounded-full bg-slate-800/80" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">{pct}% attempted</div>
              </button>
            </li>
          );
        })}
      </ul>
    </SectionShell>
  );
}

/* =================================================================== */
/*  13. Floating Raman Widget                                          */
/* =================================================================== */

export function FloatingRaman({
  metrics,
  onOpen,
}: {
  metrics: MockDashboardMetrics;
  onOpen: (prompt: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const weak = metrics.weakSubjects[0]?.key;
  const suggestions = [
    metrics.recentAttempts[0] ? "Need help with today's mistakes?" : "Which topic should I start with?",
    "Explain Question 18",
    "Generate revision notes",
    "Create flashcards from my mistakes",
    weak ? `Why is my ${weak} score dropping?` : "Ask why my score dropped",
  ];

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Ask Raman"
          className={cn(
            "fixed bottom-6 right-6 z-30 inline-flex items-center gap-2 pl-3 pr-4 py-3 rounded-full",
            "bg-slate-900 text-white shadow-[0_18px_40px_rgba(15,23,42,0.35)] hover:shadow-[0_20px_50px_rgba(15,23,42,0.45)]",
            "transition-all hover:-translate-y-0.5",
            MOTION.base,
          )}
        >
          <span className="grid place-items-center size-7 rounded-full bg-gradient-to-br from-indigo-500 to-sky-500">
            <Sparkles className="size-3.5" aria-hidden />
          </span>
          <span className="text-sm font-semibold">Ask Raman</span>
        </button>
      )}
      {open && (
        <div className="fixed bottom-6 right-6 z-30 w-[320px] rounded-3xl border border-border bg-white shadow-[0_24px_60px_rgba(15,23,42,0.25)] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white">
            <div className="flex items-center gap-2">
              <span className="grid place-items-center size-7 rounded-full bg-gradient-to-br from-indigo-500 to-sky-500">
                <Sparkles className="size-3.5" aria-hidden />
              </span>
              <div>
                <div className="text-sm font-semibold leading-tight">Raman</div>
                <div className="text-[10px] uppercase tracking-widest text-slate-300">Context-aware</div>
              </div>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close" className="opacity-70 hover:opacity-100 transition">
              <X className="size-4" />
            </button>
          </div>
          <ul className="p-2">
            {suggestions.map((s) => (
              <li key={s}>
                <button
                  onClick={() => { setOpen(false); onOpen(s); }}
                  className={cn(
                    "w-full text-left flex items-start gap-2 px-3 py-2 rounded-xl text-sm hover:bg-slate-50 transition",
                    MOTION.fast,
                  )}
                >
                  <MessageSquare className="size-4 mt-0.5 text-indigo-500 shrink-0" aria-hidden />
                  <span className="text-slate-800">{s}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

/* =================================================================== */
/*  Section shell                                                      */
/* =================================================================== */

function SectionShell({
  title,
  icon,
  subtle,
  action,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  subtle?: string;
  action?: { label: string; onClick: () => void };
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl bg-white/80 dark:bg-slate-900/60 border border-border/70 backdrop-blur-sm p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-heading text-base font-semibold tracking-tight">
            <span className="shrink-0">{icon}</span> <span className="truncate">{title}</span>
          </div>
          {subtle && <div className="text-[11px] uppercase tracking-widest text-muted-foreground mt-0.5">{subtle}</div>}
        </div>
        {action && (
          <button
            onClick={action.onClick}
            className={cn("text-xs font-semibold text-indigo-600 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded", MOTION.fast)}
          >
            {action.label} →
          </button>
        )}
      </div>
      {children}
    </section>
  );
}
