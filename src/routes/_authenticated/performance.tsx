import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  Activity, Award, BarChart3, BookOpen, Brain, ChevronDown, ChevronRight,
  Clock, Flame, GraduationCap, Layers, LineChart, Loader2, MessageSquare,
  Network, NotebookPen, Rocket, Sparkles, Target, TrendingUp, Trophy, Zap,
} from "lucide-react";

import { AppShell } from "@/components/site/app-shell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

import { getPerformanceSnapshot, getWeakTopics, getStrongTopics, type PerformanceSnapshot, type TopicRow } from "@/lib/performance.functions";
import { useExamProfile } from "@/lib/exam-context";
import { useLearningTimeline } from "@/lib/learning-continuity";
import { NextActionsPanel } from "@/components/recommendations/next-actions";
import { RevisionIntelligenceCard } from "@/components/revision/revision-intelligence-card";

export const Route = createFileRoute("/_authenticated/performance")({
  head: () => ({ meta: [
    { title: "Performance Intelligence — Anusandhan" },
    { name: "description", content: "How prepared am I? Where am I struggling? What should I do next?" },
  ] }),
  component: PerformancePage,
});

/* ─────────────── page ─────────────── */

function PerformancePage() {
  const snapFn = useServerFn(getPerformanceSnapshot);
  const weakFn = useServerFn(getWeakTopics);
  const strongFn = useServerFn(getStrongTopics);

  const snap = useQuery({
    queryKey: ["perf-snapshot"],
    queryFn: () => snapFn(),
    staleTime: 60_000,
  });
  const weak = useQuery({
    queryKey: ["perf-weak"],
    queryFn: () => weakFn({ data: { limit: 8 } }),
    staleTime: 60_000,
  });
  const strong = useQuery({
    queryKey: ["perf-strong"],
    queryFn: () => strongFn({ data: { limit: 6 } }),
    staleTime: 60_000,
  });
  const { data: profile } = useExamProfile();
  const timeline = useLearningTimeline();

  return (
    <AppShell>
      <div className="container mx-auto max-w-6xl px-4 py-6 space-y-6">
        <header className="flex items-start justify-between gap-4 flex-wrap">
          <div className="space-y-1">
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight flex items-center gap-2">
              <BarChart3 className="h-8 w-8 text-primary" /> Performance Intelligence
            </h1>
            <p className="text-muted-foreground">How prepared you are, where you're stuck, and exactly what to do next.</p>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm"><Link to="/pyqs"><Zap className="h-4 w-4 mr-1" /> PYQ session</Link></Button>
            <Button asChild size="sm"><Link to="/ai/nova"><Sparkles className="h-4 w-4 mr-1" /> Ask Raman</Link></Button>
          </div>
        </header>

        <Hero snapshot={snap.data} loading={snap.isLoading} exam={profile?.exam?.name} targetYear={profile?.prefs?.target_year ?? null} />

        <MasteryOverview snapshot={snap.data} loading={snap.isLoading} />

        <div className="grid gap-6 md:grid-cols-2">
          <WeakPanel rows={weak.data ?? []} loading={weak.isLoading} />
          <StrongPanel rows={strong.data ?? []} loading={strong.isLoading} />
        </div>

        <NextActionsPanel />

        <RevisionIntelligenceCard />

        <div className="grid gap-6 md:grid-cols-2">
          <SubjectPerformance snapshot={snap.data} loading={snap.isLoading} />
          <StudyTimeCard snapshot={snap.data} />
        </div>

        <ReadinessBreakdown snapshot={snap.data} />

        <ActivityTimeline timeline={timeline ?? []} />
      </div>
    </AppShell>
  );
}

/* ─────────────── hero ─────────────── */

function Hero({ snapshot, loading, exam, targetYear }: { snapshot?: PerformanceSnapshot; loading: boolean; exam?: string | null; targetYear?: number | null }) {
  if (loading) return <Skeleton className="h-56 w-full rounded-2xl" />;
  const readiness = Math.round(snapshot?.exam_readiness ?? 0);
  const mastery = Math.round(snapshot?.mastery?.avg_score ?? 0);
  const acc = Math.round((snapshot?.overall_accuracy ?? 0) * 100);

  return (
    <Card className="border-primary/30 bg-gradient-to-br from-primary/5 via-background to-background overflow-hidden">
      <CardContent className="pt-6">
        <div className="grid gap-6 md:grid-cols-[220px_1fr] items-center">
          <ReadinessRing value={readiness} />
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {exam ? <Badge variant="secondary" className="text-sm"><GraduationCap className="h-3 w-3 mr-1" /> {exam}</Badge> : <Badge variant="outline">No exam selected</Badge>}
              {targetYear ? <Badge variant="outline">Target {targetYear}</Badge> : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <HeroStat icon={<Trophy className="h-4 w-4" />} label="Overall accuracy" value={`${acc}%`} />
              <HeroStat icon={<Brain className="h-4 w-4" />} label="Avg mastery" value={`${mastery}%`} />
              <HeroStat icon={<Flame className="h-4 w-4 text-orange-500" />} label="Streak" value={`${snapshot?.streak?.current ?? 0}d`} sub={`Best ${snapshot?.streak?.longest ?? 0}d`} />
              <HeroStat icon={<Clock className="h-4 w-4" />} label="This week" value={`${Math.round(snapshot?.study_time?.week_minutes ?? 0)}m`} />
              <HeroStat icon={<Rocket className="h-4 w-4" />} label="PYQ sessions" value={String(snapshot?.pyq?.sessions ?? 0)} />
              <HeroStat icon={<Target className="h-4 w-4" />} label="Active topics" value={String(snapshot?.mastery?.active_concepts ?? 0)} />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function HeroStat({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border bg-card/70 p-3">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{icon}<span>{label}</span></div>
      <div className="text-2xl font-semibold mt-1">{value}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

function ReadinessRing({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(100, value));
  const r = 78; const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;
  return (
    <div className="relative mx-auto flex items-center justify-center">
      <svg width="200" height="200" viewBox="0 0 200 200">
        <circle cx="100" cy="100" r={r} stroke="hsl(var(--muted))" strokeWidth="14" fill="none" />
        <circle
          cx="100" cy="100" r={r} fill="none"
          stroke="hsl(var(--primary))" strokeWidth="14" strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
          transform="rotate(-90 100 100)"
          style={{ transition: "stroke-dasharray 700ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">Exam readiness</div>
        <div className="text-4xl font-bold">{pct}%</div>
        <div className="text-xs text-muted-foreground mt-1">
          {pct >= 80 ? "Exam-ready" : pct >= 60 ? "On track" : pct >= 40 ? "Building" : "Warming up"}
        </div>
      </div>
    </div>
  );
}

/* ─────────────── mastery overview ─────────────── */

const MASTERY_STATES: { key: string; label: string; tone: string }[] = [
  { key: "not_started", label: "Not Started", tone: "bg-muted text-muted-foreground" },
  { key: "learning", label: "Learning", tone: "bg-blue-500/15 text-blue-700 dark:text-blue-300" },
  { key: "practicing", label: "Practicing", tone: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300" },
  { key: "improving", label: "Improving", tone: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300" },
  { key: "good", label: "Good", tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  { key: "mastered", label: "Mastered", tone: "bg-primary/15 text-primary" },
  { key: "needs_revision", label: "Needs Revision", tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
];

function MasteryOverview({ snapshot, loading }: { snapshot?: PerformanceSnapshot; loading: boolean }) {
  // Mastery snapshot returns aggregated buckets (mastered/progressing/weak/active) — we mirror across the 7 states with a coarse distribution.
  const total = (snapshot?.mastery?.active_concepts ?? 0);
  const buckets = useMemo(() => {
    const m = snapshot?.mastery;
    if (!m || total === 0) return Object.fromEntries(MASTERY_STATES.map((s) => [s.key, 0]));
    // Split "progressing" evenly across practicing/improving/good; "weak" across learning/weak/needs_revision.
    const prog = m.progressing;
    const weak = m.weak;
    return {
      not_started: 0, // not tracked yet
      learning: Math.round(weak * 0.5),
      practicing: Math.round(prog * 0.4),
      improving: Math.round(prog * 0.3),
      good: Math.round(prog * 0.3),
      mastered: m.mastered,
      needs_revision: Math.round(weak * 0.5),
    } as Record<string, number>;
  }, [snapshot, total]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2"><Layers className="h-5 w-5" /> Mastery overview</CardTitle>
        <CardDescription>Distribution across the 7 mastery states.</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? <Skeleton className="h-24" /> : (
          <div className="grid gap-3 grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
            {MASTERY_STATES.map((s) => {
              const n = buckets[s.key] ?? 0;
              const pct = total ? Math.round((n / total) * 100) : 0;
              return (
                <div key={s.key} className={`rounded-xl p-3 ${s.tone}`}>
                  <div className="text-xs font-medium">{s.label}</div>
                  <div className="text-2xl font-bold mt-1">{n}</div>
                  <div className="text-[11px] opacity-80">{pct}%</div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ─────────────── weak / strong ─────────────── */

const WEAK_ACTIONS: { label: string; to: string; icon: React.ReactNode }[] = [
  { label: "Notes", to: "/ai/notes", icon: <NotebookPen className="h-3.5 w-3.5" /> },
  { label: "Flashcards", to: "/ai/flashcards-studio", icon: <Layers className="h-3.5 w-3.5" /> },
  { label: "Mind map", to: "/ai/mind-maps", icon: <Network className="h-3.5 w-3.5" /> },
  { label: "PYQs", to: "/pyqs", icon: <Zap className="h-3.5 w-3.5" /> },
  { label: "Quiz", to: "/ai/quiz-studio", icon: <BookOpen className="h-3.5 w-3.5" /> },
  { label: "Mini mock", to: "/ai/mock-tests", icon: <GraduationCap className="h-3.5 w-3.5" /> },
  { label: "Ask Raman", to: "/ai/nova", icon: <MessageSquare className="h-3.5 w-3.5" /> },
];

function WeakPanel({ rows, loading }: { rows: TopicRow[]; loading: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2 text-red-600 dark:text-red-400">
          <TrendingUp className="h-5 w-5 rotate-180" /> Weak topics
        </CardTitle>
        <CardDescription>Highest-leverage places to improve today.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16" />) :
         rows.length === 0 ? <div className="text-sm text-muted-foreground">No weak topics detected — keep practicing to build a full profile.</div> :
         rows.map((r) => (
           <div key={r.concept_id} className="rounded-lg border p-3 space-y-2">
             <div className="flex items-start justify-between gap-2">
               <div>
                 <div className="font-medium">{r.title}</div>
                 <div className="text-xs text-muted-foreground">
                   {[r.subject, r.chapter].filter(Boolean).join(" · ") || "—"}
                 </div>
               </div>
               <div className="text-right">
                 <div className="text-lg font-semibold">{Math.round((r.mastery ?? 0) * 100)}%</div>
                 <Badge variant="outline" className="text-[10px] capitalize">{(r.status ?? "weak").replace("_", " ")}</Badge>
               </div>
             </div>
             <Progress value={(r.mastery ?? 0) * 100} className="h-1.5" />
             <div className="flex flex-wrap gap-1">
               {WEAK_ACTIONS.map((a) => (
                 <Button key={a.label} asChild size="sm" variant="ghost" className="h-7 px-2 text-xs">
                   <Link to={a.to}>{a.icon}<span className="ml-1">{a.label}</span></Link>
                 </Button>
               ))}
             </div>
           </div>
         ))}
      </CardContent>
    </Card>
  );
}

function StrongPanel({ rows, loading }: { rows: TopicRow[]; loading: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
          <Award className="h-5 w-5" /> Strong topics
        </CardTitle>
        <CardDescription>Push into higher difficulty or lock in with mocks.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14" />) :
         rows.length === 0 ? <div className="text-sm text-muted-foreground">Push accuracy above 75% on a topic to unlock strong-topic recommendations.</div> :
         rows.map((r) => (
           <div key={r.concept_id} className="rounded-lg border p-3 flex items-center justify-between gap-3">
             <div>
               <div className="font-medium">{r.title}</div>
               <div className="text-xs text-muted-foreground">{[r.subject, r.chapter].filter(Boolean).join(" · ") || "—"} · {r.attempts ?? 0} attempts</div>
             </div>
             <div className="text-right">
               <div className="text-lg font-semibold text-emerald-600 dark:text-emerald-400">{Math.round((r.mastery ?? 0) * 100)}%</div>
               <div className="flex gap-1 justify-end mt-1">
                 <Button asChild size="sm" variant="ghost" className="h-6 px-2 text-[10px]"><Link to="/ai/mock-tests">Mock</Link></Button>
                 <Button asChild size="sm" variant="ghost" className="h-6 px-2 text-[10px]"><Link to="/pyqs">Hard PYQs</Link></Button>
               </div>
             </div>
           </div>
         ))}
      </CardContent>
    </Card>
  );
}

/* ─────────────── smart recs ─────────────── */

function SmartRecommendations({ weak, snapshot }: { weak: TopicRow[]; snapshot?: PerformanceSnapshot }) {
  const top = weak[0];
  if (!top && !snapshot) return null;
  const readiness = Math.round(snapshot?.exam_readiness ?? 0);
  const recs = useMemo(() => {
    const list: { title: string; sub: string; to: string; icon: React.ReactNode }[] = [];
    if (top) {
      list.push({ title: `Read notes on ${top.title}`, sub: `Mastery ${Math.round((top.mastery ?? 0) * 100)}%`, to: "/ai/notes", icon: <NotebookPen className="h-4 w-4" /> });
      list.push({ title: `Solve 10 PYQs on ${top.chapter || top.title}`, sub: "Highest-leverage next step", to: "/pyqs", icon: <Zap className="h-4 w-4" /> });
      list.push({ title: `Review flashcards on ${top.title}`, sub: "5-minute spaced review", to: "/ai/flashcards-studio", icon: <Layers className="h-4 w-4" /> });
    }
    if (readiness < 60) list.push({ title: "Take a chapter quiz", sub: "Build accuracy under time", to: "/ai/quiz-studio", icon: <BookOpen className="h-4 w-4" /> });
    if (readiness >= 60) list.push({ title: "Attempt a mini mock", sub: "Simulate exam pressure", to: "/ai/mock-tests", icon: <GraduationCap className="h-4 w-4" /> });
    return list.slice(0, 5);
  }, [top, readiness]);

  if (recs.length === 0) return null;

  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" /> Raman's next best actions</CardTitle>
        <CardDescription>Ranked by impact on your exam readiness.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
        {recs.map((r, i) => (
          <Button key={i} asChild variant="outline" className="h-auto justify-start text-left py-3 bg-background/50">
            <Link to={r.to}>
              <div className="flex items-start gap-3">
                <div className="mt-0.5 text-primary">{r.icon}</div>
                <div>
                  <div className="font-medium">{r.title}</div>
                  <div className="text-xs text-muted-foreground">{r.sub}</div>
                </div>
              </div>
            </Link>
          </Button>
        ))}
      </CardContent>
    </Card>
  );
}

/* ─────────────── subject perf ─────────────── */

function SubjectPerformance({ snapshot, loading }: { snapshot?: PerformanceSnapshot; loading: boolean }) {
  const subjects = useMemo(() => {
    const s = snapshot?.subjects ?? {};
    return Object.entries(s).map(([name, v]) => ({ name, mastery: v.mastery, concepts: v.concepts }))
      .sort((a, b) => b.mastery - a.mastery);
  }, [snapshot]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2"><LineChart className="h-5 w-5" /> Subject performance</CardTitle>
        <CardDescription>Average mastery across your syllabus.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10" />) :
         subjects.length === 0 ? <div className="text-sm text-muted-foreground">No subject data yet. Complete a PYQ session to see this.</div> :
         subjects.map((s) => <SubjectRow key={s.name} name={s.name} mastery={s.mastery} concepts={s.concepts} />)}
      </CardContent>
    </Card>
  );
}

function SubjectRow({ name, mastery, concepts }: { name: string; mastery: number; concepts: number }) {
  const [open, setOpen] = useState(false);
  const pct = Math.round(mastery * 100);
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="w-full flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/40 transition text-left">
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        <div className="flex-1">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">{name}</span>
            <span className="text-muted-foreground">{pct}% · {concepts} concepts</span>
          </div>
          <Progress value={pct} className="h-1.5 mt-1.5" />
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2 pl-7 text-xs text-muted-foreground">
        Chapter and topic drill-down updates automatically as you complete more PYQ sessions and quizzes.
      </CollapsibleContent>
    </Collapsible>
  );
}

/* ─────────────── study time / readiness / timeline ─────────────── */

function StudyTimeCard({ snapshot }: { snapshot?: PerformanceSnapshot }) {
  const t = snapshot?.study_time;
  const week = t?.week_minutes ?? 0;
  const avgDaily = Math.round(week / 7);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2"><Clock className="h-5 w-5" /> Study time</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-3 gap-3">
        <TimeStat label="Today" value={`${Math.round(t?.today_minutes ?? 0)}m`} />
        <TimeStat label="This week" value={`${Math.round(week)}m`} sub={`~${avgDaily}m/day`} />
        <TimeStat label="This month" value={`${Math.round((t?.month_minutes ?? 0) / 60)}h`} />
      </CardContent>
    </Card>
  );
}

function TimeStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border p-3 text-center">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
      {sub && <div className="text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

function ReadinessBreakdown({ snapshot }: { snapshot?: PerformanceSnapshot }) {
  const readiness = Math.round(snapshot?.exam_readiness ?? 0);
  const mastery = Math.round(snapshot?.mastery?.avg_score ?? 0);
  const acc = Math.round((snapshot?.overall_accuracy ?? 0) * 100);
  const revision = Math.min(100, Math.round(((snapshot?.mastery?.mastered ?? 0) / Math.max(1, snapshot?.mastery?.active_concepts ?? 1)) * 100));
  const consistency = Math.min(100, ((snapshot?.streak?.current ?? 0) / 30) * 100);
  const mocks = Math.min(100, ((snapshot?.pyq?.sessions ?? 0) / 20) * 100);
  const coverage = Math.min(100, ((snapshot?.mastery?.active_concepts ?? 0) / 50) * 100);

  const items = [
    { label: "Syllabus coverage", value: coverage, icon: <Target className="h-4 w-4" /> },
    { label: "Mastery", value: mastery, icon: <Brain className="h-4 w-4" /> },
    { label: "Accuracy", value: acc, icon: <Trophy className="h-4 w-4" /> },
    { label: "Revision", value: revision, icon: <BookOpen className="h-4 w-4" /> },
    { label: "Mock performance", value: mocks, icon: <GraduationCap className="h-4 w-4" /> },
    { label: "Consistency", value: consistency, icon: <Flame className="h-4 w-4" /> },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2"><Rocket className="h-5 w-5" /> Exam readiness breakdown</CardTitle>
        <CardDescription>Composite score: {readiness}%. Each pillar contributes independently.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {items.map((it) => (
          <div key={it.label} className="rounded-lg border p-3">
            <div className="flex items-center gap-2 text-sm font-medium">{it.icon}{it.label}</div>
            <div className="text-2xl font-bold mt-1">{Math.round(it.value)}%</div>
            <Progress value={it.value} className="h-1.5 mt-2" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function ActivityTimeline({ timeline }: { timeline: Array<{ id: string; kind: string; title: string; at: number }> }) {
  if (!timeline.length) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2"><Activity className="h-5 w-5" /> Recent activity</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="relative border-l border-border ml-3 space-y-3">
          {timeline.slice(0, 8).map((e) => (
            <li key={e.id} className="ml-4">
              <div className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-primary" />
              <div className="text-sm font-medium">{e.title}</div>
              <div className="text-xs text-muted-foreground">{relativeTime(e.at)} · {e.kind}</div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

function relativeTime(ms: number) {
  const diff = Date.now() - ms;
  const day = 86_400_000;
  if (diff < 60_000) return "Just now";
  if (diff < 3_600_000) return `${Math.round(diff / 60_000)}m ago`;
  if (diff < day) return `${Math.round(diff / 3_600_000)}h ago`;
  if (diff < 2 * day) return "Yesterday";
  if (diff < 7 * day) return `${Math.round(diff / day)}d ago`;
  return new Date(ms).toLocaleDateString();
}
