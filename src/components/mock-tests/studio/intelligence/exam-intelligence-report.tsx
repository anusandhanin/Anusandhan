// Exam Intelligence Report
// Composes the shared analytics VM + insight engine into a single premium
// post-mock "mentor report" surface. Purely presentational — no new
// business logic, no writes. Actions deep-link into existing routes.

import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  Sparkles, TrendingUp, TrendingDown, Minus, Target, Timer,
  Brain, AlertTriangle, Layers, BookOpen, MessageSquare, Play,
  Gauge, Trophy, Flame,
} from "lucide-react";
import { useMockAnalytics } from "../analytics/use-mock-analytics";
import { useMockInsights } from "../review/use-mock-insights";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";

type Props = {
  test: MockTest;
  attempt: MockAttempt;
  allTests: MockTest[];
  allAttempts: MockAttempt[];
  onRetry?: () => void;
  onAdaptive?: () => void;
};

export function ExamIntelligenceReport({
  test, attempt, allTests, allAttempts, onRetry, onAdaptive,
}: Props) {
  const vm = useMockAnalytics({ tests: allTests, attempts: allAttempts, continueId: null });
  const { insight } = useMockInsights({ tests: allTests, attempts: allAttempts, continueId: null });

  const pct = attempt.maxScore
    ? Math.round((Math.max(0, attempt.score || 0) / attempt.maxScore) * 100)
    : 0;

  // Improvement trend (last 6 attempts of this test, fall back to global)
  const series = useMemo(() => {
    const own = vm.trend.filter((t) => allAttempts.find((a) => a.id === t.attemptId)?.testId === test.id);
    const points = (own.length >= 2 ? own : vm.trend).slice(-6);
    return points.map((p) => ({ x: p.index, y: p.accuracy, score: p.score, max: p.maxScore }));
  }, [vm.trend, allAttempts, test.id]);

  const momentum = insight.performance.momentum;
  const MomIcon = momentum === "improving" ? TrendingUp : momentum === "declining" ? TrendingDown : Minus;
  const momTone =
    momentum === "improving" ? "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300" :
    momentum === "declining" ? "text-rose-600 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-300" :
    "text-slate-600 bg-slate-100 dark:bg-slate-900/60 dark:text-slate-300";

  // Adaptive next-mock recipe
  const nextRecipe = useMemo(() => {
    const r = insight.performance.readiness;
    const weak = insight.weaknesses[0];
    if (weak && weak.severity !== "low") {
      return {
        label: `Focused mock: ${weak.key}`,
        detail: `20 questions · adaptive difficulty · target ${Math.min(85, weak.accuracy + 20)}% accuracy`,
        difficulty: "adaptive" as const,
      };
    }
    if (r >= 75) return { label: "Full-length simulation", detail: "Full syllabus · exam-time · mixed difficulty", difficulty: "mixed" as const };
    return { label: "Adaptive mixed mock", difficulty: "adaptive" as const, detail: "25 questions · balanced across your weak areas" };
  }, [insight]);

  // Encoded seeds for generator deep-links
  const weakTopicsSeed = insight.weaknesses.slice(0, 3).map((w) => w.key).join(", ");
  const mistakePromptSeed = `Wrong answers from mock "${test.title}"`;

  return (
    <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-white to-slate-50 dark:from-slate-950 dark:to-slate-900 p-6 md:p-8 shadow-sm">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400">
            <Sparkles className="size-3.5" /> Exam Intelligence
          </div>
          <h2 className="mt-1 font-heading text-2xl md:text-3xl font-semibold tracking-tight">
            Your personalised mentor report
          </h2>
          <p className="text-sm text-muted-foreground mt-1">Every metric below is grounded in your actual attempts.</p>
        </div>
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full ${momTone}`}>
          <MomIcon className="size-3.5" /> {momentum}
        </span>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Kpi icon={Trophy} label="Score" value={`${pct}%`} sub={`${attempt.score}/${attempt.maxScore}`} tone="indigo" />
        <Kpi icon={Target} label="Predicted percentile" value={`${insight.performance.predictedPercentile}`} sub="vs. your cohort" tone="emerald" />
        <Kpi icon={Gauge}  label="Readiness" value={`${insight.performance.readiness}`} sub={insight.performance.examConfidence + " confidence"} tone="amber" />
        <Kpi icon={Flame}  label="Consistency" value={`${insight.performance.consistencyScore}`} sub={`${vm.submittedAttempts.length} attempts`} tone="rose" />
      </div>

      {/* Trend + Mistake classification */}
      <div className="grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-4 mb-6">
        <Panel title="Improvement trend" icon={TrendingUp}>
          {series.length < 2 ? (
            <EmptyRow text="Take one more mock to see your trajectory." />
          ) : (
            <>
              <Sparkline points={series} />
              <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                <span>Oldest → Latest ({series.length} attempts)</span>
                <span className="tabular-nums font-medium text-foreground">
                  {series[series.length - 1].y}% latest
                </span>
              </div>
            </>
          )}
        </Panel>

        <Panel title="Mistake classification" icon={AlertTriangle}>
          {insight.mistakes.length === 0 ? (
            <EmptyRow text="No mistakes to classify — clean sweep." />
          ) : (
            <ul className="space-y-2">
              {insight.mistakes.slice(0, 5).map((m) => (
                <li key={m.category} className="flex items-center gap-3 text-sm">
                  <span className={`size-2 rounded-full ${mistakeDot(m.category)}`} />
                  <span className="flex-1 truncate">{m.label}</span>
                  <span className="tabular-nums text-muted-foreground text-xs">{m.count}</span>
                  <span className="w-16 h-1.5 rounded-full bg-muted overflow-hidden">
                    <span className={`block h-full ${mistakeBar(m.category)}`} style={{ width: `${Math.round(m.share * 100)}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* Weak topics + Time */}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 mb-6">
        <Panel title="Topics needing attention" icon={Brain}>
          {insight.weaknesses.length === 0 ? (
            <EmptyRow text="No weak topics detected." />
          ) : (
            <ul className="space-y-2.5">
              {insight.weaknesses.slice(0, 4).map((w) => (
                <li key={w.key} className="flex items-center gap-3 text-sm">
                  <span className="flex-1 truncate font-medium">{w.key}</span>
                  <span className="tabular-nums text-xs text-muted-foreground">{w.accuracy}%</span>
                  <span className={`text-[10px] uppercase tracking-widest font-semibold px-1.5 py-0.5 rounded ${
                    w.severity === "high" ? "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300" :
                    w.severity === "medium" ? "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" :
                    "bg-slate-100 text-slate-700 dark:bg-slate-900/40 dark:text-slate-300"
                  }`}>{w.severity}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Time & pacing" icon={Timer}>
          <div className="grid grid-cols-3 gap-2 text-center">
            <MiniStat label="Pacing" value={`${insight.time.pacingScore}`} suffix="/100" />
            <MiniStat label="Sec / Q" value={`${insight.time.avgSecPerQ}`} />
            <MiniStat label="Target" value={`${insight.time.recommendedPacingSec}`} suffix="s" />
          </div>
          <div className="mt-3 space-y-1 text-xs text-muted-foreground">
            {insight.time.slowSections[0] && <div>Slower in <span className="text-foreground font-medium">{insight.time.slowSections[0]}</span></div>}
            {insight.time.rushedSections[0] && <div>Rushed in <span className="text-foreground font-medium">{insight.time.rushedSections[0]}</span></div>}
          </div>
        </Panel>
      </div>

      {/* Strategy card */}
      <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/30 p-5 mb-4">
        <div className="flex items-start gap-3">
          <div className="size-10 rounded-xl bg-indigo-600 text-white grid place-items-center shrink-0">
            <Sparkles className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-700 dark:text-indigo-300">Recommended next mock</div>
            <div className="mt-0.5 font-heading text-lg font-semibold">{nextRecipe.label}</div>
            <div className="text-sm text-muted-foreground">{nextRecipe.detail}</div>
          </div>
          <button
            onClick={onAdaptive || onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shrink-0"
          >
            <Play className="size-4" /> Build it
          </button>
        </div>
      </div>

      {/* One-click generators */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        <ActionTile
          icon={Layers}
          label="Flashcards from mistakes"
          desc={`${attempt.wrong || 0} wrong answers`}
          to="/ai/flashcards-studio"
          search={{ seed: mistakePromptSeed, source: "mock", testId: test.id }}
        />
        <ActionTile
          icon={BookOpen}
          label="Notes on weak topics"
          desc={weakTopicsSeed || "Auto-picked topics"}
          to="/notes/workspace"
          search={{ seed: weakTopicsSeed || "Weak topics", source: "mock", testId: test.id }}
        />
        <ActionTile
          icon={Play}
          label="Retry as adaptive"
          desc="Same syllabus, tuned difficulty"
          onClick={onAdaptive || onRetry}
        />
        <ActionTile
          icon={MessageSquare}
          label="Ask Raman"
          desc="Explain a mistake or plan next week"
          to="/ai/nova"
          search={{ ctx: "mock-review", testId: test.id }}
        />
      </div>
    </section>
  );
}

/* ============================== Sub-components ============================== */

function Kpi({
  icon: Icon, label, value, sub, tone,
}: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; sub?: string; tone: "indigo" | "emerald" | "amber" | "rose" }) {
  const tones: Record<string, string> = {
    indigo:  "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-300",
    emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300",
    amber:   "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300",
    rose:    "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300",
  };
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-2">
        <span className={`size-8 rounded-lg grid place-items-center ${tones[tone]}`}><Icon className="size-4" /></span>
        <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{label}</span>
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>}
    </div>
  );
}

function Panel({
  title, icon: Icon, children,
}: { title: string; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 mb-3">
        <Icon className="size-4 text-indigo-500" />
        <h3 className="font-heading font-semibold text-sm">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function EmptyRow({ text }: { text: string }) {
  return <p className="text-sm text-muted-foreground">{text}</p>;
}

function MiniStat({ label, value, suffix }: { label: string; value: string; suffix?: string }) {
  return (
    <div className="rounded-xl bg-muted/40 p-2.5">
      <div className="text-xl font-semibold tabular-nums">{value}<span className="text-xs text-muted-foreground font-normal">{suffix || ""}</span></div>
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground mt-0.5">{label}</div>
    </div>
  );
}

function Sparkline({ points }: { points: { x: number; y: number }[] }) {
  const w = 320, h = 90, pad = 6;
  const xs = points.map((_, i) => i);
  const ys = points.map((p) => p.y);
  const minY = Math.min(...ys, 0);
  const maxY = Math.max(...ys, 100);
  const nx = (i: number) => pad + (i / Math.max(1, xs.length - 1)) * (w - pad * 2);
  const ny = (y: number) => h - pad - ((y - minY) / Math.max(1, maxY - minY)) * (h - pad * 2);
  const d = points.map((p, i) => `${i === 0 ? "M" : "L"} ${nx(i)} ${ny(p.y)}`).join(" ");
  const last = points[points.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-24">
      <defs>
        <linearGradient id="spark-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="rgb(99 102 241)" stopOpacity="0.25" />
          <stop offset="100%" stopColor="rgb(99 102 241)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L ${nx(points.length - 1)} ${h - pad} L ${nx(0)} ${h - pad} Z`} fill="url(#spark-fill)" />
      <path d={d} fill="none" stroke="rgb(99 102 241)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={nx(points.length - 1)} cy={ny(last.y)} r="3.5" fill="rgb(99 102 241)" />
    </svg>
  );
}

function ActionTile({
  icon: Icon, label, desc, to, search, onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string; desc: string;
  to?: string; search?: Record<string, unknown>; onClick?: () => void;
}) {
  const body = (
    <div className="group flex items-start gap-3 rounded-2xl border border-border bg-card p-4 hover:border-indigo-300 dark:hover:border-indigo-700 hover:-translate-y-[1px] transition text-left w-full h-full">
      <span className="size-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 grid place-items-center shrink-0">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <div className="font-semibold text-sm leading-tight">{label}</div>
        <div className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{desc}</div>
      </div>
    </div>
  );
  if (onClick) return <button onClick={onClick} className="text-left">{body}</button>;
  return (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    <Link to={to as any} search={search as any}>{body}</Link>
  );
}

/* ============================== Helpers ============================== */

function mistakeDot(cat: string) {
  switch (cat) {
    case "conceptual":    return "bg-rose-500";
    case "careless":      return "bg-amber-500";
    case "guessing":      return "bg-violet-500";
    case "time_pressure": return "bg-sky-500";
    case "skipped":       return "bg-slate-400";
    default:              return "bg-slate-400";
  }
}
function mistakeBar(cat: string) {
  switch (cat) {
    case "conceptual":    return "bg-rose-500";
    case "careless":      return "bg-amber-500";
    case "guessing":      return "bg-violet-500";
    case "time_pressure": return "bg-sky-500";
    case "skipped":       return "bg-slate-400";
    default:              return "bg-slate-400";
  }
}
