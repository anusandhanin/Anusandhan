import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, useEffect, useRef } from "react";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";
import {
  BarChart3, Activity, Target, Clock, Flame, Trophy, Award, BookOpenCheck,
  TrendingUp, TrendingDown, Sparkles, Download, Printer, FileText,
  Zap, Brain, Layers, Wand2, GraduationCap, Network, Image as ImageIcon,
  CalendarRange, Bookmark, RefreshCw, Eye, EyeOff, ArrowUp, ArrowDown,
  ChevronDown, Filter,
} from "lucide-react";
import jsPDF from "jspdf";
import { AppShell } from "@/components/site/app-shell";
import {
  loadSnapshot, speedReport, accuracyReport, subjectReport,
  chapterReport, topicReport, timeline, compareWindow, studyHeatmap,
  insightCards, levelProgress, type Range,
} from "@/lib/mock-analytics";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "Performance Analytics — Anusandhan" },
      { name: "description", content: "Premium analytics dashboard with speed, accuracy, subject, topic, and AI insight reports." },
    ],
  }),
  component: AnalyticsPage,
});

// Widget toggle persistence
type WidgetKey =
  | "overview" | "speed" | "accuracy" | "subject" | "chapter" | "topic"
  | "difficulty" | "timeline" | "comparison" | "heatmap" | "insights" | "reports";
const LS_WIDGETS = "anusandhan.analytics.widgets.v1";
const DEFAULT_WIDGETS: Record<WidgetKey, boolean> = {
  overview: true, speed: true, accuracy: true, subject: true, chapter: true,
  topic: true, difficulty: true, timeline: true, comparison: true,
  heatmap: true, insights: true, reports: true,
};

const PALETTE = ["hsl(var(--brand))", "#8b5cf6", "#22c55e", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899", "#a78bfa"];

function AnalyticsPage() {
  const [range, setRange] = useState<Range>("30d");
  const [granularity, setGranularity] = useState<"day" | "week" | "month">("day");
  const [widgets, setWidgets] = useState<Record<WidgetKey, boolean>>(DEFAULT_WIDGETS);
  const [tick, setTick] = useState(0);
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const w = JSON.parse(localStorage.getItem(LS_WIDGETS) || "null");
      if (w) setWidgets({ ...DEFAULT_WIDGETS, ...w });
    } catch {}
  }, []);
  useEffect(() => {
    localStorage.setItem(LS_WIDGETS, JSON.stringify(widgets));
  }, [widgets]);

  const snap = useMemo(() => loadSnapshot(range), [range, tick]);
  const speed = useMemo(() => speedReport(snap), [snap]);
  const acc = useMemo(() => accuracyReport(snap), [snap]);
  const subjects = useMemo(() => subjectReport(snap), [snap]);
  const chapters = useMemo(() => chapterReport(snap), [snap]);
  const topics = useMemo(() => topicReport(snap), [snap]);
  const tl = useMemo(() => timeline(snap, granularity), [snap, granularity]);
  const lvl = useMemo(() => levelProgress(snap.totals.xp), [snap]);
  const insights = useMemo(() => insightCards(snap), [snap]);
  const heatmap = useMemo(() => studyHeatmap(snap), [snap]);

  const empty = snap.totals.mockTests === 0;

  return (
    <AppShell>
      <div ref={reportRef} className="space-y-6">
        {/* HEADER */}
        <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-soft text-brand text-xs font-semibold mb-2">
              <Sparkles className="size-3" /> Premium Performance Analytics
            </div>
            <h1 className="font-heading text-3xl md:text-4xl font-bold tracking-tight">Your learning, measured.</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Speed, accuracy, subjects, topics, and AI insights — all in one workspace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              value={range}
              onChange={(v) => setRange(v as Range)}
              options={[{ v: "7d", l: "7d" }, { v: "30d", l: "30d" }, { v: "90d", l: "90d" }, { v: "all", l: "All" }]}
            />
            <button onClick={() => setTick(tick + 1)} className="size-9 grid place-items-center rounded-xl border border-border bg-card hover:bg-muted" title="Refresh"><RefreshCw className="size-4" /></button>
            <WidgetMenu widgets={widgets} setWidgets={setWidgets} />
            <ReportMenu snap={snap} subjects={subjects} chapters={chapters} />
          </div>
        </header>

        {empty && (
          <div className="bg-card border border-border rounded-3xl p-10 text-center">
            <div className="size-14 mx-auto rounded-2xl bg-brand-soft text-brand grid place-items-center mb-3"><BarChart3 className="size-7" /></div>
            <h2 className="font-heading text-xl font-bold mb-1">No analytics yet</h2>
            <p className="text-sm text-muted-foreground mb-4">Take a mock test to populate your analytics dashboard.</p>
            <Link to="/ai/mock-tests" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand text-brand-foreground font-semibold text-sm">
              <GraduationCap className="size-4" /> Open Mock Test Studio
            </Link>
          </div>
        )}

        {/* OVERVIEW */}
        {widgets.overview && (
          <Section title="Overall Performance" icon={Activity}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Stat icon={Target} label="Accuracy" value={`${snap.totals.accuracy}%`} accent="text-emerald-600" />
              <Stat icon={Zap} label="Avg Speed" value={`${snap.totals.speedSecPerQ}s/Q`} accent="text-amber-600" />
              <Stat icon={Flame} label="Consistency" value={`${snap.totals.consistencyPct}%`} accent="text-orange-600" />
              <Stat icon={BookOpenCheck} label="Mock Tests" value={snap.totals.mockTests} accent="text-brand" />
              <Stat icon={FileText} label="Questions" value={snap.totals.questions} />
              <Stat icon={Target} label="Correct" value={snap.totals.correct} accent="text-emerald-600" />
              <Stat icon={TrendingDown} label="Wrong" value={snap.totals.wrong} accent="text-rose-600" />
              <Stat icon={EyeOff} label="Skipped" value={snap.totals.skipped} accent="text-slate-500" />
              <Stat icon={TrendingDown} label="Negative" value={`-${snap.totals.negative}`} accent="text-rose-600" />
              <Stat icon={Clock} label="Study Time" value={fmtMin(snap.totals.timeMinutes)} />
              <Stat icon={Sparkles} label="Total XP" value={snap.totals.xp.toLocaleString()} accent="text-brand" />
              <Stat icon={Award} label="Level" value={snap.totals.level} accent="text-violet-600" />
            </div>
            <div className="grid md:grid-cols-3 gap-3 mt-3">
              <Card>
                <Row label="Current streak" value={<span className="flex items-center gap-1"><Flame className="size-4 text-orange-500" /> {snap.totals.streak} days</span>} />
                <Row label="Longest streak" value={`${snap.totals.longestStreak} days`} />
              </Card>
              <Card>
                <div className="text-xs text-muted-foreground mb-1">Level {lvl.lvl} → {lvl.lvl + 1}</div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-brand transition-all" style={{ width: `${lvl.pct}%` }} />
                </div>
                <div className="text-xs text-muted-foreground mt-1">{snap.totals.xp - lvl.cur} / {lvl.next - lvl.cur} XP</div>
              </Card>
              <Card>
                <Row label="Certificates earned" value={<Link to="/certificates" className="text-brand font-semibold flex items-center gap-1"><Trophy className="size-4" /> View</Link>} />
                <Row label="Bookmarks" value={<Link to="/bookmarks" className="text-brand font-semibold flex items-center gap-1"><Bookmark className="size-4" /> Open</Link>} />
              </Card>
            </div>
          </Section>
        )}

        {/* SPEED */}
        {widgets.speed && (
          <Section title="Speed Analytics" icon={Zap}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Stat icon={Clock} label="Avg time / Q" value={`${speed.avgSecPerQ}s`} />
              <Stat icon={Zap} label="Fastest subject" value={speed.fastestSubject ? `${speed.fastestSubject.subject} · ${speed.fastestSubject.sec}s` : "—"} small />
              <Stat icon={Clock} label="Slowest subject" value={speed.slowestSubject ? `${speed.slowestSubject.subject} · ${speed.slowestSubject.sec}s` : "—"} small />
              <Stat icon={TrendingUp} label="Fastest correct" value={`${speed.fastestCorrectSec}s`} />
              <Stat icon={TrendingDown} label="Slowest correct" value={`${speed.slowestCorrectSec}s`} />
              <Stat icon={TrendingDown} label="Time lost" value={`${speed.timeLostMin} min`} accent="text-rose-600" />
              <Stat icon={TrendingUp} label="Time saved" value={`${speed.timeSavedMin} min`} accent="text-emerald-600" />
            </div>
            <div className="grid lg:grid-cols-2 gap-3 mt-3">
              <ChartCard title="Time distribution">
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={speed.distribution}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="bucket" fontSize={11} />
                    <YAxis fontSize={11} />
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    <Bar dataKey="count" fill="hsl(var(--brand))" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard title="Speed trend (sec/Q)">
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={speed.trend}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="date" fontSize={10} />
                    <YAxis fontSize={11} />
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    <Line type="monotone" dataKey="secPerQ" stroke="hsl(var(--brand))" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard title="Per-question time (recent)" className="lg:col-span-2">
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={speed.byQuestion}>
                    <defs>
                      <linearGradient id="qt" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--brand))" stopOpacity={0.5} />
                        <stop offset="100%" stopColor="hsl(var(--brand))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="i" fontSize={10} />
                    <YAxis fontSize={11} />
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    <Area type="monotone" dataKey="sec" stroke="hsl(var(--brand))" fill="url(#qt)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>
          </Section>
        )}

        {/* ACCURACY */}
        {widgets.accuracy && (
          <Section title="Accuracy Analytics" icon={Target}>
            <div className="grid md:grid-cols-4 gap-3">
              <Stat icon={Target} label="Overall" value={`${acc.overall}%`} accent="text-emerald-600" />
              <Stat icon={Sparkles} label="Guess accuracy" value={`${acc.guessAccuracy}%`} small placeholder />
              <Stat icon={BookOpenCheck} label="Subjects tracked" value={acc.bySubject.length} />
              <Stat icon={Layers} label="Topics tracked" value={acc.byTopic.length} />
            </div>
            <div className="grid lg:grid-cols-2 gap-3 mt-3">
              <ChartCard title="Accuracy trend">
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={acc.trend}>
                    <defs><linearGradient id="ac" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#22c55e" stopOpacity={0.5} /><stop offset="100%" stopColor="#22c55e" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="date" fontSize={10} />
                    <YAxis fontSize={11} domain={[0, 100]} />
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    <Area type="monotone" dataKey="accuracy" stroke="#22c55e" fill="url(#ac)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard title="By difficulty">
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={acc.byDifficulty} dataKey="accuracy" nameKey="key" innerRadius={50} outerRadius={80} label={(d: any) => `${d.key} ${d.accuracy}%`}>
                      {acc.byDifficulty.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard title="Accuracy by subject" className="lg:col-span-2">
                <div className="space-y-2">
                  {acc.bySubject.length === 0 && <div className="text-sm text-muted-foreground">No subject data yet.</div>}
                  {acc.bySubject.slice(0, 8).map((s) => <BarRow key={s.key} label={s.key} value={s.accuracy} meta={`${s.correct}/${s.total}`} />)}
                </div>
              </ChartCard>
              <ChartCard title="Top chapters">
                <div className="space-y-2">
                  {acc.byChapter.slice(0, 8).map((s) => <BarRow key={s.key} label={s.key} value={s.accuracy} meta={`${s.correct}/${s.total}`} />)}
                </div>
              </ChartCard>
              <ChartCard title="Top topics">
                <div className="space-y-2">
                  {acc.byTopic.slice(0, 8).map((s) => <BarRow key={s.key} label={s.key} value={s.accuracy} meta={`${s.correct}/${s.total}`} />)}
                </div>
              </ChartCard>
            </div>
          </Section>
        )}

        {/* SUBJECTS */}
        {widgets.subject && subjects.length > 0 && (
          <Section title="Subject Analytics" icon={BookOpenCheck}>
            <div className="grid md:grid-cols-2 gap-3">
              {subjects.map((s) => (
                <Card key={s.subject}>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-heading font-bold">{s.subject}</h3>
                    <span className={`text-sm font-bold ${s.accuracy >= 70 ? "text-emerald-600" : s.accuracy >= 50 ? "text-amber-600" : "text-rose-600"}`}>{s.accuracy}%</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center text-xs mb-3">
                    <Mini label="Attempted" v={s.attempted} />
                    <Mini label="Correct" v={s.correct} color="text-emerald-600" />
                    <Mini label="Wrong" v={s.wrong} color="text-rose-600" />
                    <Mini label="Avg s/Q" v={`${s.avgSec}s`} />
                  </div>
                  <div className="text-xs space-y-1">
                    <div><span className="text-muted-foreground">Strong: </span><span className="text-emerald-600 font-medium">{s.strongChapters.join(", ") || "—"}</span></div>
                    <div><span className="text-muted-foreground">Weak: </span><span className="text-rose-600 font-medium">{s.weakChapters.join(", ") || "—"}</span></div>
                    <div className="mt-2 p-2 rounded-lg bg-muted/50 text-muted-foreground"><Sparkles className="size-3 inline mr-1" /> {s.suggestion}</div>
                  </div>
                </Card>
              ))}
            </div>
          </Section>
        )}

        {/* CHAPTERS */}
        {widgets.chapter && chapters.length > 0 && (
          <Section title="Chapter Analytics" icon={Layers}>
            <Card>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground border-b border-border">
                      <th className="py-2 pr-3">Chapter</th>
                      <th className="py-2 pr-3">Subject</th>
                      <th className="py-2 pr-3">Mastery</th>
                      <th className="py-2 pr-3">Confidence</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Mocks</th>
                      <th className="py-2 pr-3">Avg Score</th>
                      <th className="py-2 pr-3">Weak concepts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chapters.slice(0, 12).map((c) => (
                      <tr key={c.chapter} className="border-b border-border/50 last:border-0">
                        <td className="py-2 pr-3 font-medium">{c.chapter}</td>
                        <td className="py-2 pr-3 text-muted-foreground">{c.subject}</td>
                        <td className="py-2 pr-3"><MasteryBar v={c.mastery} /></td>
                        <td className="py-2 pr-3">{c.confidence}%</td>
                        <td className="py-2 pr-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${c.revisionStatus === "Mastered" ? "bg-emerald-100 text-emerald-700" : c.revisionStatus === "In progress" ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700"}`}>{c.revisionStatus}</span>
                        </td>
                        <td className="py-2 pr-3">{c.mockTests}</td>
                        <td className="py-2 pr-3">{c.avgScore}</td>
                        <td className="py-2 pr-3 text-xs text-muted-foreground">{c.weakConcepts.join(", ") || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </Section>
        )}

        {/* TOPICS */}
        {widgets.topic && (
          <Section title="Topic Analytics" icon={Brain}>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
              <Card>
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-600 mb-2 flex items-center gap-1"><TrendingUp className="size-3" /> Best topics</h4>
                <ul className="space-y-1.5 text-sm">
                  {topics.best.length === 0 && <li className="text-muted-foreground text-xs">—</li>}
                  {topics.best.map((t) => <li key={t.key} className="flex justify-between"><span className="truncate pr-2">{t.key}</span><span className="text-emerald-600 font-semibold">{t.accuracy}%</span></li>)}
                </ul>
              </Card>
              <Card>
                <h4 className="text-xs font-bold uppercase tracking-wider text-rose-600 mb-2 flex items-center gap-1"><TrendingDown className="size-3" /> Weakest topics</h4>
                <ul className="space-y-1.5 text-sm">
                  {topics.weakest.length === 0 && <li className="text-muted-foreground text-xs">—</li>}
                  {topics.weakest.map((t) => <li key={t.key} className="flex justify-between"><span className="truncate pr-2">{t.key}</span><span className="text-rose-600 font-semibold">{t.accuracy}%</span></li>)}
                </ul>
              </Card>
              <Card>
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-600 mb-2 flex items-center gap-1"><RefreshCw className="size-3" /> Frequently incorrect</h4>
                <ul className="space-y-1.5 text-sm">
                  {topics.frequentlyIncorrect.length === 0 && <li className="text-muted-foreground text-xs">—</li>}
                  {topics.frequentlyIncorrect.map((t) => <li key={t.key} className="flex justify-between"><span className="truncate pr-2">{t.key}</span><span className="text-amber-700 font-semibold">{t.wrong}×</span></li>)}
                </ul>
              </Card>
              <Card>
                <h4 className="text-xs font-bold uppercase tracking-wider text-brand mb-2 flex items-center gap-1"><ArrowUp className="size-3" /> Improvement since last mock</h4>
                <ul className="space-y-1.5 text-sm">
                  {topics.improvement.length === 0 && <li className="text-muted-foreground text-xs">Needs 2+ attempts.</li>}
                  {topics.improvement.map((t) => (
                    <li key={t.key} className="flex justify-between">
                      <span className="truncate pr-2">{t.key}</span>
                      <span className={`font-semibold ${t.deltaPct >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                        {t.deltaPct >= 0 ? "+" : ""}{t.deltaPct}%
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card className="md:col-span-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-violet-600 mb-2 flex items-center gap-1"><Sparkles className="size-3" /> Revision priority <PlaceholderTag /></h4>
                <ol className="space-y-2 text-sm">
                  {topics.priority.map((p, i) => (
                    <li key={p.key} className="flex gap-3 items-start">
                      <span className="size-6 rounded-lg bg-brand-soft text-brand grid place-items-center font-bold text-xs">{i + 1}</span>
                      <div className="flex-1"><div className="font-semibold">{p.key}</div><div className="text-xs text-muted-foreground">{p.reason}</div></div>
                    </li>
                  ))}
                </ol>
              </Card>
            </div>
          </Section>
        )}

        {/* DIFFICULTY */}
        {widgets.difficulty && (
          <Section title="Difficulty Analytics" icon={Filter}>
            <div className="grid md:grid-cols-4 gap-3">
              {["easy", "medium", "hard", "mixed"].map((d) => {
                const row = acc.byDifficulty.find((x) => x.key === d);
                return (
                  <Card key={d}>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-bold capitalize">{d}</h4>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${d === "easy" ? "bg-emerald-100 text-emerald-700" : d === "medium" ? "bg-amber-100 text-amber-700" : d === "hard" ? "bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-700"}`}>{row?.total || 0} Q</span>
                    </div>
                    <Row label="Accuracy" value={`${row?.accuracy || 0}%`} />
                    <Row label="Avg time" value={`${row?.avgSec || 0}s`} />
                    <Row label="Mistakes" value={`${(row?.total || 0) - (row?.correct || 0)}`} />
                    <Row label="Confidence" value={<span className="text-muted-foreground text-xs">Placeholder</span>} />
                  </Card>
                );
              })}
            </div>
          </Section>
        )}

        {/* TIMELINE */}
        {widgets.timeline && (
          <Section title="Progress Timeline" icon={CalendarRange}
            actions={<Segmented value={granularity} onChange={(v) => setGranularity(v as any)} options={[{v:"day",l:"Daily"},{v:"week",l:"Weekly"},{v:"month",l:"Monthly"}]} />}>
            <div className="grid lg:grid-cols-2 gap-3">
              <ChartCard title="Accuracy & study time">
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={tl}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="date" fontSize={10} />
                    <YAxis fontSize={11} />
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="accuracy" stroke="#22c55e" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="studyMin" stroke="hsl(var(--brand))" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard title="XP growth">
                <ResponsiveContainer width="100%" height={240}>
                  <AreaChart data={tl}>
                    <defs><linearGradient id="xp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.5} /><stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="date" fontSize={10} />
                    <YAxis fontSize={11} />
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    <Area type="monotone" dataKey="xp" stroke="#8b5cf6" fill="url(#xp)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard title="Mock tests taken" className="lg:col-span-2">
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={tl}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="date" fontSize={10} />
                    <YAxis fontSize={11} allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    <Bar dataKey="attempts" fill="hsl(var(--brand))" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>
          </Section>
        )}

        {/* COMPARISON */}
        {widgets.comparison && (
          <Section title="Comparison Analytics" icon={TrendingUp}>
            <div className="grid md:grid-cols-3 gap-3">
              <CompareCard label="This week vs last" cmp={compareWindow(snap, 7, "accuracy")} unit="%" />
              <CompareCard label="This month vs last" cmp={compareWindow(snap, 30, "accuracy")} unit="%" />
              <CompareCard label="Attempts (30d)" cmp={compareWindow(snap, 30, "attempts")} />
            </div>
            <div className="grid md:grid-cols-2 gap-3 mt-3">
              <ChartCard title="Subjects (accuracy)">
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={subjects.slice(0, 6).map((s) => ({ name: s.subject, accuracy: s.accuracy }))}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="name" fontSize={10} />
                    <YAxis fontSize={11} domain={[0, 100]} />
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    <Bar dataKey="accuracy" fill="#22c55e" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard title="Difficulty (accuracy)">
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={acc.byDifficulty}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="key" fontSize={10} />
                    <YAxis fontSize={11} domain={[0, 100]} />
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    <Bar dataKey="accuracy" fill="#8b5cf6" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>
          </Section>
        )}

        {/* HEATMAP */}
        {widgets.heatmap && (
          <Section title="Learning Heatmaps" icon={Flame}>
            <Card>
              <div className="text-xs text-muted-foreground mb-3">Study minutes over the last 90 days</div>
              <Heatmap cells={heatmap} />
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-3">
                <span>Less</span>
                {[0, 1, 2, 3, 4].map((i) => <span key={i} className="size-3 rounded-sm" style={{ background: heatColor(i * 20) }} />)}
                <span>More</span>
              </div>
            </Card>
          </Section>
        )}

        {/* AI INSIGHTS */}
        {widgets.insights && (
          <Section title="AI Insight Cards" icon={Sparkles} actions={<PlaceholderTag />}>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3">
              <InsightCard icon={TrendingUp} title="Biggest strength" value={insights.biggestStrength} tone="emerald" />
              <InsightCard icon={TrendingDown} title="Biggest weakness" value={insights.biggestWeakness} tone="rose" />
              <InsightCard icon={ArrowUp} title="Most improved subject" value={insights.mostImprovedSubject} tone="brand" />
              <InsightCard icon={Layers} title="Most difficult chapter" value={insights.mostDifficultChapter} tone="amber" />
              <InsightCard icon={BookOpenCheck} title="Recommended next chapter" value={insights.recommendedNextChapter} tone="violet" />
              <InsightCard icon={TrendingUp} title="Predicted improvement" value={`+${insights.predictedImprovementPct}%`} tone="emerald" />
              <InsightCard icon={Clock} title="Suggested daily study" value={`${insights.suggestedDailyMinutes} min`} tone="brand" />
              <InsightCard icon={Target} title="Estimated readiness" value={`${insights.estimatedReadinessPct}%`} tone="violet" />
            </div>
            <Card className="mt-3">
              <h4 className="font-bold mb-2 text-sm">Continue with</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <QuickLink to="/ai/nova" icon={Sparkles} label="Ask Raman" />
                <QuickLink to="/ai/notes" icon={FileText} label="Generate Notes" />
                <QuickLink to="/ai/quiz-studio" icon={Wand2} label="Practice Quiz" />
                <QuickLink to="/ai/flashcards-studio" icon={Layers} label="Flashcards" />
                <QuickLink to="/ai/study-planner" icon={CalendarRange} label="Study Plan" />
                <QuickLink to="/ai/mind-maps" icon={Network} label="Mind Map" />
                <QuickLink to="/ai/infographics" icon={ImageIcon} label="Infographic" />
                <QuickLink to="/ai/mock-tests" icon={GraduationCap} label="New Mock Test" />
              </div>
            </Card>
          </Section>
        )}

        {/* REPORTS */}
        {widgets.reports && (
          <Section title="Smart Reports" icon={Download}>
            <div className="grid md:grid-cols-3 gap-3">
              <ReportCard title="Daily report" desc="Today's activity, XP, and accuracy."
                onPdf={() => exportPdf("daily", snap, subjects, chapters)}
                onCsv={() => exportCsv("daily", snap)} />
              <ReportCard title="Weekly report" desc="Last 7 days breakdown."
                onPdf={() => exportPdf("weekly", snap, subjects, chapters)}
                onCsv={() => exportCsv("weekly", snap)} />
              <ReportCard title="Monthly report" desc="Last 30 days, subject + topic stats."
                onPdf={() => exportPdf("monthly", snap, subjects, chapters)}
                onCsv={() => exportCsv("monthly", snap)} />
              <ReportCard title="Subject report" desc="Per-subject deep dive."
                onPdf={() => exportPdf("subject", snap, subjects, chapters)}
                onCsv={() => exportCsv("subject", snap, subjects)} />
              <ReportCard title="Exam preparation" desc="Readiness, weak areas, plan."
                onPdf={() => exportPdf("exam", snap, subjects, chapters)}
                onCsv={() => exportCsv("exam", snap)} />
              <ReportCard title="Progress summary" desc="XP, level, streak, certificates."
                onPdf={() => exportPdf("summary", snap, subjects, chapters)}
                onCsv={() => exportCsv("summary", snap)} />
            </div>
          </Section>
        )}
      </div>
    </AppShell>
  );
}

/* ---------------- UI primitives ---------------- */

function Section({ title, icon: Icon, children, actions }: { title: string; icon: any; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-lg font-bold flex items-center gap-2">
          <span className="size-8 rounded-xl bg-brand-soft text-brand grid place-items-center"><Icon className="size-4" /></span>
          {title}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`bg-card border border-border rounded-2xl p-4 ${className}`}>{children}</div>;
}

function ChartCard({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <h3 className="text-sm font-bold mb-2">{title}</h3>
      {children}
    </Card>
  );
}

function Stat({ icon: Icon, label, value, accent = "", small = false, placeholder = false }: { icon: any; label: string; value: any; accent?: string; small?: boolean; placeholder?: boolean }) {
  return (
    <div className="bg-card border border-border rounded-2xl p-3">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
        <Icon className="size-3.5" /> {label}
        {placeholder && <span className="ml-auto text-[8px] px-1 py-0.5 rounded bg-amber-100 text-amber-700 font-bold">AI</span>}
      </div>
      <div className={`${small ? "text-sm" : "text-xl"} font-bold ${accent}`}>{value}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="flex items-center justify-between py-1 text-sm"><span className="text-muted-foreground">{label}</span><span className="font-semibold">{value}</span></div>;
}

function Mini({ label, v, color = "" }: { label: string; v: any; color?: string }) {
  return <div className="bg-muted/40 rounded-lg p-2"><div className={`font-bold text-sm ${color}`}>{v}</div><div className="text-[10px] text-muted-foreground">{label}</div></div>;
}

function BarRow({ label, value, meta }: { label: string; value: number; meta?: string }) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1"><span className="truncate pr-2">{label}</span><span className="text-muted-foreground">{meta} · <span className="font-semibold text-foreground">{value}%</span></span></div>
      <div className="h-2 bg-muted rounded-full overflow-hidden"><div className={`h-full transition-all ${value >= 70 ? "bg-emerald-500" : value >= 50 ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${value}%` }} /></div>
    </div>
  );
}

function MasteryBar({ v }: { v: number }) {
  return (
    <div className="flex items-center gap-2 min-w-[120px]">
      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden"><div className={`h-full ${v >= 70 ? "bg-emerald-500" : v >= 40 ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${v}%` }} /></div>
      <span className="text-xs font-semibold w-9 text-right">{v}%</span>
    </div>
  );
}

function CompareCard({ label, cmp, unit = "" }: { label: string; cmp: { current: number; previous: number; deltaPct: number }; unit?: string }) {
  const up = cmp.deltaPct >= 0;
  return (
    <Card>
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      <div className="flex items-baseline gap-2">
        <div className="text-2xl font-bold">{cmp.current}{unit}</div>
        <div className={`text-sm font-semibold flex items-center ${up ? "text-emerald-600" : "text-rose-600"}`}>
          {up ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}{Math.abs(cmp.deltaPct)}%
        </div>
      </div>
      <div className="text-xs text-muted-foreground mt-1">Previous: {cmp.previous}{unit}</div>
    </Card>
  );
}

function InsightCard({ icon: Icon, title, value, tone }: { icon: any; title: string; value: string; tone: "emerald" | "rose" | "brand" | "amber" | "violet" }) {
  const styles: Record<string, string> = {
    emerald: "from-emerald-50 to-white border-emerald-200 text-emerald-700",
    rose: "from-rose-50 to-white border-rose-200 text-rose-700",
    brand: "from-blue-50 to-white border-blue-200 text-brand",
    amber: "from-amber-50 to-white border-amber-200 text-amber-700",
    violet: "from-violet-50 to-white border-violet-200 text-violet-700",
  };
  return (
    <div className={`bg-gradient-to-br ${styles[tone]} border rounded-2xl p-4 relative`}>
      <div className="absolute top-2 right-2 text-[8px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 font-bold">AI</div>
      <Icon className="size-5 mb-2" />
      <div className="text-[11px] uppercase tracking-wider font-semibold opacity-80">{title}</div>
      <div className="text-base font-bold mt-1 text-foreground">{value}</div>
    </div>
  );
}

function QuickLink({ to, icon: Icon, label }: { to: string; icon: any; label: string }) {
  return (
    <Link to={to} className="flex items-center gap-2 px-3 py-2 rounded-xl border border-border hover:bg-muted transition text-sm">
      <Icon className="size-4 text-brand" /> {label}
    </Link>
  );
}

function PlaceholderTag() {
  return <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-bold">AI placeholder</span>;
}

function Segmented({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { v: string; l: string }[] }) {
  return (
    <div className="inline-flex max-w-full overflow-x-auto bg-muted rounded-xl p-1 text-xs font-semibold scrollbar-none">
      {options.map((o) => (
        <button key={o.v} onClick={() => onChange(o.v)} className={`shrink-0 px-3 py-1.5 rounded-lg transition ${value === o.v ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{o.l}</button>
      ))}
    </div>
  );
}

function WidgetMenu({ widgets, setWidgets }: { widgets: Record<WidgetKey, boolean>; setWidgets: (w: Record<WidgetKey, boolean>) => void }) {
  const [open, setOpen] = useState(false);
  const keys = Object.keys(widgets) as WidgetKey[];
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="h-9 px-3 inline-flex items-center gap-1 rounded-xl border border-border bg-card text-sm font-medium hover:bg-muted">
        <Eye className="size-4" /> Widgets <ChevronDown className="size-3" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-1 w-56 bg-card border border-border rounded-xl shadow-lg z-20 p-2 max-h-80 overflow-y-auto">
            {keys.map((k) => (
              <label key={k} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-muted cursor-pointer text-sm capitalize">
                <input type="checkbox" checked={widgets[k]} onChange={(e) => setWidgets({ ...widgets, [k]: e.target.checked })} />
                {k}
              </label>
            ))}
            <button className="w-full text-xs px-2 py-1.5 rounded-lg hover:bg-muted text-muted-foreground mt-1" onClick={() => setWidgets(DEFAULT_WIDGETS)}>Reset layout</button>
          </div>
        </>
      )}
    </div>
  );
}

function ReportMenu({ snap, subjects, chapters }: { snap: ReturnType<typeof loadSnapshot>; subjects: ReturnType<typeof subjectReport>; chapters: ReturnType<typeof chapterReport> }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="h-9 px-3 inline-flex items-center gap-1 rounded-xl bg-brand text-brand-foreground text-sm font-semibold">
        <Download className="size-4" /> Export <ChevronDown className="size-3" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-1 w-48 bg-card border border-border rounded-xl shadow-lg z-20 p-1">
            <MenuItem icon={FileText} label="PDF report" onClick={() => { exportPdf("summary", snap, subjects, chapters); setOpen(false); }} />
            <MenuItem icon={Download} label="CSV export" onClick={() => { exportCsv("summary", snap, subjects); setOpen(false); }} />
            <MenuItem icon={Download} label="Excel (.xls)" onClick={() => { exportExcel(snap, subjects, chapters); setOpen(false); }} />
            <MenuItem icon={Printer} label="Print" onClick={() => { window.print(); setOpen(false); }} />
          </div>
        </>
      )}
    </div>
  );
}

function MenuItem({ icon: Icon, label, onClick }: { icon: any; label: string; onClick: () => void }) {
  return <button onClick={onClick} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-muted text-sm"><Icon className="size-4" /> {label}</button>;
}

function ReportCard({ title, desc, onPdf, onCsv }: { title: string; desc: string; onPdf: () => void; onCsv: () => void }) {
  return (
    <Card>
      <h4 className="font-bold mb-1">{title}</h4>
      <p className="text-xs text-muted-foreground mb-3">{desc}</p>
      <div className="flex gap-2">
        <button onClick={onPdf} className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold"><FileText className="size-3" /> PDF</button>
        <button onClick={onCsv} className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-border text-xs font-semibold hover:bg-muted"><Download className="size-3" /> CSV</button>
        <button onClick={() => window.print()} className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-border text-xs font-semibold hover:bg-muted"><Printer className="size-3" /></button>
      </div>
    </Card>
  );
}

/* ---------------- Heatmap ---------------- */
function heatColor(v: number) {
  if (v <= 0) return "hsl(220 14% 92%)";
  const pct = Math.min(1, v / 100);
  const l = 88 - pct * 50;
  return `hsl(217 91% ${l}%)`;
}
function Heatmap({ cells }: { cells: { date: string; value: number }[] }) {
  // 13 weeks × 7 days
  const weeks: { date: string; value: number }[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return (
    <div className="flex gap-1 overflow-x-auto">
      {weeks.map((w, wi) => (
        <div key={wi} className="flex flex-col gap-1">
          {w.map((c) => (
            <div key={c.date} title={`${c.date} · ${c.value} min`} className="size-3.5 rounded-sm" style={{ background: heatColor(c.value) }} />
          ))}
        </div>
      ))}
    </div>
  );
}

/* ---------------- Helpers + exports ---------------- */
function fmtMin(m: number) {
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

function downloadBlob(name: string, body: BlobPart, type: string) {
  const blob = new Blob([body], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

function exportCsv(kind: string, snap: ReturnType<typeof loadSnapshot>, subjects?: ReturnType<typeof subjectReport>) {
  const rows: string[] = [];
  rows.push(`Anusandhan — ${kind} report`);
  rows.push(`Generated,${new Date().toISOString()}`);
  rows.push("");
  rows.push("Metric,Value");
  rows.push(`Mock tests,${snap.totals.mockTests}`);
  rows.push(`Accuracy,${snap.totals.accuracy}%`);
  rows.push(`Avg speed,${snap.totals.speedSecPerQ}s/Q`);
  rows.push(`Study minutes,${snap.totals.timeMinutes}`);
  rows.push(`XP,${snap.totals.xp}`);
  rows.push(`Level,${snap.totals.level}`);
  rows.push(`Streak,${snap.totals.streak}`);
  if (subjects && subjects.length) {
    rows.push("");
    rows.push("Subject,Attempted,Correct,Wrong,Accuracy,AvgSec");
    for (const s of subjects) rows.push(`${csvCell(s.subject)},${s.attempted},${s.correct},${s.wrong},${s.accuracy}%,${s.avgSec}`);
  }
  downloadBlob(`anusandhan-${kind}-${Date.now()}.csv`, rows.join("\n"), "text/csv");
}
function csvCell(v: string) { return `"${v.replace(/"/g, '""')}"`; }

function exportExcel(snap: ReturnType<typeof loadSnapshot>, subjects: ReturnType<typeof subjectReport>, chapters: ReturnType<typeof chapterReport>) {
  // Simple HTML-table-as-xls — opens in Excel.
  const html = `<html><body>
    <h2>Anusandhan Performance Report</h2>
    <p>Generated: ${new Date().toLocaleString()}</p>
    <table border="1"><tr><th>Metric</th><th>Value</th></tr>
      <tr><td>Mock tests</td><td>${snap.totals.mockTests}</td></tr>
      <tr><td>Accuracy</td><td>${snap.totals.accuracy}%</td></tr>
      <tr><td>Avg speed (sec/Q)</td><td>${snap.totals.speedSecPerQ}</td></tr>
      <tr><td>Study minutes</td><td>${snap.totals.timeMinutes}</td></tr>
      <tr><td>XP</td><td>${snap.totals.xp}</td></tr>
      <tr><td>Level</td><td>${snap.totals.level}</td></tr>
    </table>
    <h3>Subjects</h3>
    <table border="1"><tr><th>Subject</th><th>Attempted</th><th>Correct</th><th>Wrong</th><th>Accuracy</th></tr>
      ${subjects.map((s) => `<tr><td>${s.subject}</td><td>${s.attempted}</td><td>${s.correct}</td><td>${s.wrong}</td><td>${s.accuracy}%</td></tr>`).join("")}
    </table>
    <h3>Chapters</h3>
    <table border="1"><tr><th>Chapter</th><th>Subject</th><th>Mastery</th><th>Mocks</th></tr>
      ${chapters.slice(0, 30).map((c) => `<tr><td>${c.chapter}</td><td>${c.subject}</td><td>${c.mastery}%</td><td>${c.mockTests}</td></tr>`).join("")}
    </table>
  </body></html>`;
  downloadBlob(`anusandhan-analytics-${Date.now()}.xls`, html, "application/vnd.ms-excel");
}

function exportPdf(kind: string, snap: ReturnType<typeof loadSnapshot>, subjects: ReturnType<typeof subjectReport>, chapters: ReturnType<typeof chapterReport>) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  let y = 50;
  doc.setFont("helvetica", "bold").setFontSize(20).text("Anusandhan", 40, y);
  doc.setFontSize(12).setFont("helvetica", "normal").text(`Performance Analytics — ${kind} report`, 40, y + 18);
  doc.setFontSize(9).setTextColor(120).text(`Generated ${new Date().toLocaleString()}`, 40, y + 34);
  doc.setTextColor(0);
  y += 70;

  doc.setFont("helvetica", "bold").setFontSize(13).text("Overview", 40, y); y += 18;
  const stats = [
    ["Mock tests", String(snap.totals.mockTests)],
    ["Accuracy", `${snap.totals.accuracy}%`],
    ["Avg speed", `${snap.totals.speedSecPerQ}s/Q`],
    ["Study time", `${snap.totals.timeMinutes} min`],
    ["Correct / Wrong / Skipped", `${snap.totals.correct} / ${snap.totals.wrong} / ${snap.totals.skipped}`],
    ["XP / Level", `${snap.totals.xp} / L${snap.totals.level}`],
    ["Streak", `${snap.totals.streak} days`],
  ];
  doc.setFontSize(10).setFont("helvetica", "normal");
  for (const [k, v] of stats) { doc.text(`${k}:`, 50, y); doc.text(v, 250, y); y += 14; }

  y += 12;
  doc.setFont("helvetica", "bold").setFontSize(13).text("Subjects", 40, y); y += 18;
  doc.setFontSize(10).setFont("helvetica", "normal");
  for (const s of subjects.slice(0, 12)) {
    if (y > 760) { doc.addPage(); y = 50; }
    doc.text(`${s.subject}`, 50, y);
    doc.text(`${s.accuracy}% acc · ${s.correct}/${s.attempted} · ${s.avgSec}s`, 250, y);
    y += 14;
  }

  y += 12;
  if (y > 700) { doc.addPage(); y = 50; }
  doc.setFont("helvetica", "bold").setFontSize(13).text("Chapter mastery", 40, y); y += 18;
  doc.setFontSize(10).setFont("helvetica", "normal");
  for (const c of chapters.slice(0, 20)) {
    if (y > 780) { doc.addPage(); y = 50; }
    doc.text(`${c.chapter}`, 50, y);
    doc.text(`${c.mastery}% · ${c.revisionStatus}`, 350, y);
    y += 14;
  }
  doc.setFontSize(8).setTextColor(140).text("AI insights & predictions are placeholders until GPT-5.5 is connected.", 40, 820, { maxWidth: w - 80 });
  doc.save(`anusandhan-${kind}-${Date.now()}.pdf`);
}
