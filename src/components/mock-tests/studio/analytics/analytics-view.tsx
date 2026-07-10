// Premium Analytics view — reads the shared MockAnalyticsViewModel and
// composes cards, charts, heatmap, predictions and recommendations.
// No local recomputation of any performance metric.

import { lazy, Suspense, useMemo } from "react";
import {
  ArrowLeft, Gauge, Target, Timer, Activity, TrendingUp, Sparkles,
  Trophy, Flame, AlertCircle, ChevronRight,
} from "lucide-react";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";
import { useMockAnalytics } from "./use-mock-analytics";
import { formatHours } from "../dashboard/metrics";
import type {
  MockAnalyticsViewModel, TopicHeatCell, MockAnalyticsInsight,
} from "./analytics-view-model";

// Recharts is heavy — lazy load the trend chart so the rest of the view
// can render instantly on mobile.
const TrendChart = lazy(() => import("./trend-chart").then((m) => ({ default: m.TrendChart })));

export type StudioAnalyticsProps = {
  tests: MockTest[];
  attempts: MockAttempt[];
  continueId: string | null;
  onBack: () => void;
  onCreate: () => void;
  onPyq: () => void;
  onLibrary: () => void;
  onReview: (a: MockAttempt) => void;
};

export function StudioAnalytics(props: StudioAnalyticsProps) {
  const model = useMockAnalytics({
    tests: props.tests,
    attempts: props.attempts,
    continueId: props.continueId,
  });

  if (model.totalAttempts === 0) {
    return <EmptyState onBack={props.onBack} onCreate={props.onCreate} />;
  }

  return (
    <div className="space-y-6">
      <Header model={model} onBack={props.onBack} />

      <PerformanceOverview model={model} />

      <section className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card title="Accuracy & readiness over time" icon={TrendingUp}>
          <Suspense fallback={<div className="h-56 grid place-items-center text-xs text-muted-foreground">Loading chart…</div>}>
            <TrendChart trend={model.trend} />
          </Suspense>
        </Card>
        <Card title="Daily activity" icon={Activity}>
          <DailyActivity model={model} />
        </Card>
      </section>

      <SubjectAnalysis model={model} />

      <TopicHeatmap model={model} />

      <section className="grid gap-4 lg:grid-cols-2">
        <DifficultyAnalysis model={model} />
        <TimeManagement model={model} />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <MistakeAnalysis model={model} />
        <Predictions model={model} />
      </section>

      <Recommendations
        model={model}
        onCreate={props.onCreate}
        onPyq={props.onPyq}
        onLibrary={props.onLibrary}
      />

      <Insights model={model} />

      <RecentTable model={model} onReview={props.onReview} />
    </div>
  );
}

/* ------------------------------ Header ------------------------------ */

function Header({ model, onBack }: { model: MockAnalyticsViewModel; onBack: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Back
        </button>
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-semibold tracking-tight truncate">
            Performance intelligence
          </h1>
          <p className="text-xs text-muted-foreground">
            {model.totalAttempts} mocks · {model.streakDays}-day streak · {formatHours(model.studyTimeSec)} of practice
          </p>
        </div>
      </div>
      <div className="text-xs text-muted-foreground inline-flex items-center gap-1">
        <Sparkles className="size-3.5 text-indigo-500" /> Powered by MockAnalyticsViewModel
      </div>
    </div>
  );
}

/* ------------------------- Performance Overview ------------------------- */

function PerformanceOverview({ model }: { model: MockAnalyticsViewModel }) {
  type Tone = "ok" | "info" | "warn";
  const speedTone: Tone = model.avgSecPerQuestion <= 60 ? "ok" : model.avgSecPerQuestion <= 90 ? "info" : "warn";
  const cards: { icon: typeof Gauge; label: string; value: string; tone: Tone }[] = [
    { icon: Gauge, label: "Readiness", value: `${model.readiness}%`, tone: toneFor(model.readiness) },
    { icon: Target, label: "Accuracy", value: `${model.overallAccuracy}%`, tone: toneFor(model.overallAccuracy) },
    { icon: Timer, label: "Speed", value: `${model.avgSecPerQuestion}s / Q`, tone: speedTone },
    { icon: Activity, label: "Consistency", value: `${model.consistencyScore}%`, tone: toneFor(model.consistencyScore) },
    { icon: Trophy, label: "Est. percentile", value: `${model.percentileEstimate}`, tone: toneFor(model.percentileEstimate) },
    { icon: Flame, label: "Study time", value: formatHours(model.studyTimeSec), tone: "info" },
  ];
  return (
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((c) => (
        <div key={c.label} className={`rounded-2xl border p-4 ${toneStyle(c.tone)}`}>
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider opacity-80">
            <span>{c.label}</span>
            <c.icon className="size-4" />
          </div>
          <div className="mt-2 text-2xl font-heading font-semibold">{c.value}</div>
        </div>
      ))}
    </section>
  );
}

/* ------------------------- Subject Analysis ------------------------- */

function SubjectAnalysis({ model }: { model: MockAnalyticsViewModel }) {
  const strongest = model.strongSubjects[0];
  const weakest = model.weakSubjects[0];
  return (
    <section className="grid gap-4 lg:grid-cols-[1fr_1fr_2fr]">
      <SubjectCard title="Strongest subject" stat={strongest} tone="ok" />
      <SubjectCard title="Weakest subject" stat={weakest} tone="warn" />
      <Card title="Subject accuracy" icon={Target}>
        <div className="space-y-2">
          {model.subjectStats.length === 0 ? (
            <p className="text-xs text-muted-foreground">Not enough tagged data yet.</p>
          ) : (
            model.subjectStats.map((s) => (
              <div key={s.key} className="flex items-center gap-3">
                <span className="text-sm min-w-[8rem] truncate">{s.key}</span>
                <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-indigo-500"
                    style={{ width: `${Math.min(100, s.accuracy)}%` }}
                  />
                </div>
                <span className="tabular-nums text-xs w-10 text-right">{Math.round(s.accuracy)}%</span>
              </div>
            ))
          )}
        </div>
      </Card>
    </section>
  );
}

function SubjectCard({
  title, stat, tone,
}: { title: string; stat?: { key: string; accuracy: number; total: number }; tone: "ok" | "warn" }) {
  return (
    <div className={`rounded-2xl border p-4 ${toneStyle(tone)}`}>
      <div className="text-xs font-semibold uppercase tracking-wider opacity-80">{title}</div>
      {stat ? (
        <>
          <div className="mt-2 text-lg font-heading font-semibold truncate">{stat.key}</div>
          <div className="text-sm opacity-80">{Math.round(stat.accuracy)}% · {stat.total} Qs</div>
        </>
      ) : (
        <p className="text-xs opacity-70 mt-2">Attempt more tagged questions.</p>
      )}
    </div>
  );
}

/* ------------------------- Topic Heatmap ------------------------- */

function TopicHeatmap({ model }: { model: MockAnalyticsViewModel }) {
  return (
    <Card title="Topic heatmap" icon={Sparkles}>
      {model.topicHeatmap.length === 0 ? (
        <p className="text-xs text-muted-foreground">No tagged topics yet.</p>
      ) : (
        <>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {model.topicHeatmap.slice(0, 24).map((c) => (
              <HeatCell key={c.key} cell={c} />
            ))}
          </div>
          <Legend className="mt-3" />
        </>
      )}
    </Card>
  );
}

function HeatCell({ cell }: { cell: TopicHeatCell }) {
  const style: Record<TopicHeatCell["status"], string> = {
    mastered: "bg-emerald-100 border-emerald-300 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-200",
    improving: "bg-amber-100 border-amber-300 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200",
    struggling: "bg-rose-100 border-rose-300 text-rose-900 dark:bg-rose-900/30 dark:text-rose-200",
    untouched: "bg-muted border-border text-muted-foreground",
  };
  return (
    <div className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${style[cell.status]}`}>
      <span className="text-xs truncate">{cell.key}</span>
      <span className="text-[11px] tabular-nums font-semibold">{cell.accuracy}%</span>
    </div>
  );
}

function Legend({ className = "" }: { className?: string }) {
  const items: [TopicHeatCell["status"], string][] = [
    ["mastered", "Mastered"], ["improving", "Improving"],
    ["struggling", "Struggling"], ["untouched", "Untouched"],
  ];
  return (
    <div className={`flex flex-wrap gap-3 text-[11px] text-muted-foreground ${className}`}>
      {items.map(([k, label]) => (
        <span key={k} className="inline-flex items-center gap-1">
          <span className={`inline-block size-2.5 rounded ${swatch(k)}`} />
          {label}
        </span>
      ))}
    </div>
  );
}

function swatch(s: TopicHeatCell["status"]) {
  return s === "mastered" ? "bg-emerald-400"
       : s === "improving" ? "bg-amber-400"
       : s === "struggling" ? "bg-rose-400"
       : "bg-muted-foreground/40";
}

/* ------------------------- Difficulty ------------------------- */

function DifficultyAnalysis({ model }: { model: MockAnalyticsViewModel }) {
  return (
    <Card title="Difficulty analysis" icon={Target}>
      <div className="space-y-3">
        {model.difficultyStats.map((d) => (
          <div key={d.level} className="grid grid-cols-[5rem_1fr_auto] items-center gap-3">
            <span className="text-xs capitalize font-medium">{d.level}</span>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-indigo-500" style={{ width: `${Math.min(100, d.accuracy)}%` }} />
            </div>
            <span className="text-xs tabular-nums text-muted-foreground">
              {d.accuracy}% · {d.avgSecPerQ}s
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ------------------------- Time Management ------------------------- */

function TimeManagement({ model }: { model: MockAnalyticsViewModel }) {
  const tm = model.timeManagement;
  return (
    <Card title="Time management" icon={Timer}>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <Stat label="Avg / question" value={`${tm.avgSecPerQ}s`} />
        <Stat label="Pace trend" value={tm.paceTrend} />
        <Stat label="Fastest section" value={tm.fastestSection ? `${tm.fastestSection.name} · ${tm.fastestSection.avgSecPerQ}s` : "—"} />
        <Stat label="Slowest section" value={tm.slowestSection ? `${tm.slowestSection.name} · ${tm.slowestSection.avgSecPerQ}s` : "—"} />
        <Stat label="Time lost" value={formatHours(tm.timeLostSec)} />
        <Stat label="Completion" value={`${model.completionRate}%`} />
      </div>
    </Card>
  );
}

/* ------------------------- Mistakes ------------------------- */

function MistakeAnalysis({ model }: { model: MockAnalyticsViewModel }) {
  const m = model.mistakes;
  const rows: { key: keyof typeof m; label: string }[] = [
    { key: "conceptual", label: "Conceptual" },
    { key: "careless", label: "Careless" },
    { key: "guessing", label: "Guessing" },
    { key: "skipped", label: "Skipped" },
    { key: "overconfident", label: "Overconfident" },
  ];
  const total = m.total || 1;
  return (
    <Card title="Mistake analysis" icon={AlertCircle}>
      {m.total === 0 ? (
        <p className="text-xs text-muted-foreground">Perfect run so far. Keep going.</p>
      ) : (
        <div className="space-y-2">
          {rows.map((r) => {
            const v = m[r.key];
            const pct = Math.round((v / total) * 100);
            return (
              <div key={r.key} className="flex items-center gap-3">
                <span className="text-xs min-w-[7rem]">{r.label}</span>
                <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-rose-500" style={{ width: `${pct}%` }} />
                </div>
                <span className="text-[11px] tabular-nums w-10 text-right">{v}</span>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

/* ------------------------- Predictions ------------------------- */

function Predictions({ model }: { model: MockAnalyticsViewModel }) {
  const p = model.predictions;
  return (
    <Card title="Predictions" icon={TrendingUp}>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <Stat label="Expected score" value={`${p.expectedScorePct}%`} />
        <Stat label="Expected percentile" value={`${p.expectedPercentile}`} />
        <Stat label="Readiness" value={`${p.readiness}%`} />
        <Stat label="Exam confidence" value={p.examConfidence} />
        {p.prepDaysRemaining !== null && (
          <Stat label="Days to exam" value={`${p.prepDaysRemaining}`} />
        )}
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">
        Heuristic estimates from your recent mocks. Recomputed as new attempts arrive.
      </p>
    </Card>
  );
}

/* ------------------------- Recommendations ------------------------- */

function Recommendations({
  model, onCreate, onPyq, onLibrary,
}: {
  model: MockAnalyticsViewModel;
  onCreate: () => void; onPyq: () => void; onLibrary: () => void;
}) {
  if (!model.recommendations.length) return null;
  return (
    <Card title="Next moves" icon={Sparkles}>
      <div className="grid gap-2 sm:grid-cols-2">
        {model.recommendations.map((r) => (
          <button
            key={r.id}
            onClick={() => {
              if (r.action === "create") onCreate();
              else if (r.action === "pyq") onPyq();
              else if (r.action === "library" || r.action === "continue") onLibrary();
            }}
            className="text-left rounded-xl border border-border p-3 hover:border-indigo-400 transition-colors"
          >
            <div className="text-sm font-semibold">{r.title}</div>
            <div className="text-[11px] text-muted-foreground mt-1 line-clamp-2">{r.reason}</div>
            <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
              {r.actionLabel} <ChevronRight className="size-3" />
            </div>
          </button>
        ))}
      </div>
    </Card>
  );
}

/* ------------------------- Insights ------------------------- */

function Insights({ model }: { model: MockAnalyticsViewModel }) {
  if (!model.insights.length) return null;
  return (
    <Card title="AI insights" icon={Sparkles}>
      <ul className="space-y-2">
        {model.insights.map((i) => (
          <InsightRow key={i.id} insight={i} />
        ))}
      </ul>
    </Card>
  );
}

function InsightRow({ insight }: { insight: MockAnalyticsInsight }) {
  const tone = insight.tone === "positive"
    ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:bg-emerald-900/20 dark:text-emerald-200"
    : insight.tone === "warning"
    ? "border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-900/20 dark:text-amber-200"
    : "border-border bg-muted";
  return (
    <li className={`rounded-xl border p-3 ${tone}`}>
      <div className="text-sm font-semibold">{insight.title}</div>
      <div className="text-xs opacity-80 mt-0.5">{insight.detail}</div>
    </li>
  );
}

/* ------------------------- Recent table ------------------------- */

function RecentTable({
  model, onReview,
}: { model: MockAnalyticsViewModel; onReview: (a: MockAttempt) => void }) {
  const rows = useMemo(() => model.trend.slice(-8).reverse(), [model.trend]);
  if (!rows.length) return null;
  return (
    <Card title="Recent attempts" icon={Activity}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground text-left">
            <tr>
              <th className="py-1.5">Date</th>
              <th>Accuracy</th>
              <th>Score</th>
              <th>Speed</th>
              <th>Readiness</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const attempt = model.submittedAttempts.find((a) => a.id === p.attemptId);
              return (
                <tr key={p.attemptId} className="border-t border-border">
                  <td className="py-1.5 whitespace-nowrap">{new Date(p.date).toLocaleDateString()}</td>
                  <td>{p.accuracy}%</td>
                  <td>{p.score}/{p.maxScore || "—"}</td>
                  <td>{p.avgSecPerQ}s</td>
                  <td>{p.readiness}%</td>
                  <td>
                    {attempt && (
                      <button
                        onClick={() => onReview(attempt)}
                        className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                      >
                        Review
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/* ------------------------- Daily activity ------------------------- */

function DailyActivity({ model }: { model: MockAnalyticsViewModel }) {
  const max = Math.max(1, ...model.dailyActivity.map((d) => d.attempts));
  return (
    <div className="flex items-end gap-1 h-40">
      {model.dailyActivity.map((d) => {
        const h = (d.attempts / max) * 100;
        return (
          <div
            key={d.date}
            className="flex-1 min-w-[6px] rounded-t bg-indigo-500/70 hover:bg-indigo-500 transition-colors"
            style={{ height: `${h}%`, minHeight: d.attempts ? 4 : 2 }}
            title={`${d.date} · ${d.attempts} attempts · ${d.accuracy}%`}
            aria-label={`${d.date}: ${d.attempts} attempts, ${d.accuracy}% accuracy`}
          />
        );
      })}
    </div>
  );
}

/* ------------------------- Primitives ------------------------- */

function Card({
  title, icon: Icon, children,
}: { title: string; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <header className="flex items-center gap-2 mb-3">
        <Icon className="size-4 text-indigo-500" />
        <h2 className="font-heading font-semibold text-sm">{title}</h2>
      </header>
      {children}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="font-heading font-semibold text-base capitalize">{value}</div>
    </div>
  );
}

function toneFor(v: number): "ok" | "info" | "warn" {
  if (v >= 70) return "ok";
  if (v >= 45) return "info";
  return "warn";
}

function toneStyle(tone: "ok" | "info" | "warn") {
  return tone === "ok" ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:bg-emerald-900/20 dark:text-emerald-200 dark:border-emerald-800"
       : tone === "warn" ? "border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-900/20 dark:text-amber-200 dark:border-amber-800"
       : "border-border bg-card";
}

function EmptyState({ onBack, onCreate }: { onBack: () => void; onCreate: () => void }) {
  return (
    <div className="rounded-3xl border border-border p-10 text-center space-y-3">
      <Sparkles className="size-8 mx-auto text-indigo-500" />
      <h1 className="font-heading text-2xl font-semibold">No analytics yet</h1>
      <p className="text-sm text-muted-foreground">
        Take one mock to unlock readiness, subject analysis, topic heatmap and predictions.
      </p>
      <div className="flex justify-center gap-2 pt-2">
        <button onClick={onBack} className="px-4 py-2 rounded-xl border border-border text-sm">Back</button>
        <button onClick={onCreate} className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-semibold">
          Generate a mock
        </button>
      </div>
    </div>
  );
}
