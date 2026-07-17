import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  Brain, Sparkles, TrendingUp, TrendingDown, Clock, Bookmark, Target,
  CheckCircle2, XCircle, MinusCircle, Search, Loader2, Calendar,
  Activity, Timer, ArrowRight, Filter, ChevronRight, Flame,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { getLearningHub, getMistakeBook, type LearningHubData } from "@/lib/learning-engine.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";

export const Route = createFileRoute("/_authenticated/ai/learning")({
  head: () => ({
    meta: [
      { title: "Learning Hub — Anusandhan" },
      { name: "description", content: "Your personal learning memory powered by Raman." },
    ],
  }),
  component: LearningHubPage,
  errorComponent: ({ error }) => (
    <AppShell><div className="p-8 text-destructive">Failed to load: {error.message}</div></AppShell>
  ),
});

/* ────────────────────────────────────────────────────────────── */

function LearningHubPage() {
  const fetchHub = useServerFn(getLearningHub);
  const { data, isLoading } = useQuery({
    queryKey: ["learning-hub"],
    queryFn: () => fetchHub(),
    staleTime: 30_000,
  });

  return (
    <AppShell>
      <PageCanvas>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        <Header />
        {isLoading || !data ? <HubSkeleton /> : <HubBody data={data} />}
      </div>
          </PageCanvas>
    </AppShell>
  );
}

function Header() {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
      <div>
        <div className="flex items-center gap-2 text-xs font-medium text-primary">
          <Brain className="h-4 w-4" /> RAMAN · LEARNING MEMORY
        </div>
        <h1 className="mt-1 text-3xl sm:text-4xl font-semibold tracking-tight">Learning Hub</h1>
        <p className="text-muted-foreground mt-1">
          Your personal learning memory, powered by Raman. Every mock, quiz, and challenge lives here.
        </p>
      </div>
      <Link to="/ai/mock-tests">
        <Button variant="secondary" className="gap-2">
          <Sparkles className="h-4 w-4" /> New Mock
        </Button>
      </Link>
    </div>
  );
}

function HubSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
      </div>
      <Skeleton className="h-64 rounded-xl" />
      <div className="grid md:grid-cols-2 gap-4">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────── */

function HubBody({ data }: { data: LearningHubData }) {
  const empty = data.overview.total_events === 0;
  if (empty) return <EmptyState />;

  return (
    <>
      <OverviewGrid data={data} />
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid grid-cols-2 sm:grid-cols-5 w-full sm:w-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="mistakes">Mistake Book</TabsTrigger>
          <TabsTrigger value="topics">Topics</TabsTrigger>
          <TabsTrigger value="time">Time</TabsTrigger>
          <TabsTrigger value="coming">Coming Soon</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6 space-y-6">
          <div className="grid md:grid-cols-2 gap-4">
            <TimelineCard timeline={data.timeline} />
            <RecentEventsCard recent={data.recent} />
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <ConfidenceCard c={data.confidence} />
            <TimeOverviewCard time={data.time} />
          </div>
        </TabsContent>

        <TabsContent value="mistakes" className="mt-6">
          <MistakeBookPanel />
        </TabsContent>

        <TabsContent value="topics" className="mt-6">
          <div className="grid md:grid-cols-2 gap-4">
            <TopicListCard title="Weak Topics" icon={<TrendingDown className="h-4 w-4 text-destructive" />}
              rows={data.weak_topics.map(t => ({ subject: t.subject, topic: t.topic, value: `${t.mistakes} mistakes`, tone: "destructive" as const }))}
              empty="No weak topics yet." />
            <TopicListCard title="Strong Topics" icon={<TrendingUp className="h-4 w-4 text-emerald-500" />}
              rows={data.strong_topics.map(t => ({ subject: t.subject, topic: t.topic, value: `${t.correct} correct`, tone: "emerald" as const }))}
              empty="Keep practising — strengths will surface here." />
          </div>
        </TabsContent>

        <TabsContent value="time" className="mt-6 space-y-4">
          <TimeOverviewCard time={data.time} expanded />
        </TabsContent>

        <TabsContent value="coming" className="mt-6">
          <ComingSoonGrid />
        </TabsContent>
      </Tabs>
    </>
  );
}

/* ────────────────────────────────────────────────────────────── */

function OverviewGrid({ data }: { data: LearningHubData }) {
  const o = data.overview;
  const items = [
    { label: "Total Events", value: o.total_events, icon: Activity, tone: "text-primary" },
    { label: "Attempted", value: o.questions_attempted, icon: Target, tone: "text-foreground" },
    { label: "Correct", value: o.correct, icon: CheckCircle2, tone: "text-emerald-500" },
    { label: "Wrong", value: o.wrong, icon: XCircle, tone: "text-destructive" },
    { label: "Skipped", value: o.skipped, icon: MinusCircle, tone: "text-muted-foreground" },
    { label: "Bookmarked", value: o.bookmarked, icon: Bookmark, tone: "text-amber-500" },
    { label: "Streak (days)", value: o.streak_days, icon: Flame, tone: "text-orange-500" },
    { label: "Last activity", value: o.last_activity_at ? relTime(o.last_activity_at) : "—", icon: Clock, tone: "text-foreground" },
  ];
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {items.map((it) => (
        <Card key={it.label} className="border-border/60 bg-gradient-to-br from-card to-card/60 backdrop-blur">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <it.icon className={`h-3.5 w-3.5 ${it.tone}`} /> {it.label}
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{it.value}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function TimelineCard({ timeline }: { timeline: LearningHubData["timeline"] }) {
  const byDay = useMemo(() => {
    const m = new Map<string, LearningHubData["timeline"]>();
    for (const t of timeline) {
      const arr = m.get(t.day) ?? [];
      arr.push(t); m.set(t.day, arr);
    }
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [timeline]);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Calendar className="h-4 w-4 text-primary" /> Learning Timeline
        </CardTitle>
      </CardHeader>
      <CardContent>
        {byDay.length === 0 ? (
          <p className="text-sm text-muted-foreground">No activity in the last 14 days.</p>
        ) : (
          <ScrollArea className="h-64 pr-3">
            <ol className="relative border-l border-border/60 ml-2 space-y-4">
              {byDay.map(([day, groups]) => (
                <li key={day} className="ml-4">
                  <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-primary/70 ring-4 ring-primary/10" />
                  <div className="text-sm font-medium">{formatDay(day)}</div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {groups.map((g) => (
                      <Badge key={g.source} variant="secondary" className="text-xs">
                        {sourceLabel(g.source)} · {g.count}
                      </Badge>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}

function RecentEventsCard({ recent }: { recent: LearningHubData["recent"] }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Activity className="h-4 w-4 text-primary" /> Recent Learning Events
        </CardTitle>
      </CardHeader>
      <CardContent>
        {recent.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing yet.</p>
        ) : (
          <ScrollArea className="h-64 pr-2">
            <ul className="space-y-1.5">
              {recent.map((e) => (
                <li key={e.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-accent/40 transition">
                  <OutcomeDot outcome={e.outcome ?? e.event_type} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">
                      {e.topic || e.subject || e.event_type.replace(/_/g, " ")}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      {sourceLabel(e.source ?? "")}{e.mock_name ? ` · ${e.mock_name}` : ""} · {relTime(e.occurred_at)}
                    </div>
                  </div>
                  {e.duration_seconds ? (
                    <div className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                      <Timer className="h-3 w-3 inline mr-0.5" />{e.duration_seconds}s
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}

function ConfidenceCard({ c }: { c: LearningHubData["confidence"] }) {
  const cells = [
    { label: "High-confidence · Correct", value: c.hc_correct, tone: "bg-emerald-500/15 text-emerald-500" },
    { label: "High-confidence · Wrong",   value: c.hc_wrong,   tone: "bg-destructive/15 text-destructive" },
    { label: "Low-confidence · Correct",  value: c.lc_correct, tone: "bg-primary/15 text-primary" },
    { label: "Low-confidence · Wrong",    value: c.lc_wrong,   tone: "bg-muted text-muted-foreground" },
  ];
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4 text-primary" /> Confidence Overview
        </CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3">
        {cells.map((cell) => (
          <div key={cell.label} className={`rounded-xl p-4 ${cell.tone}`}>
            <div className="text-xs opacity-80">{cell.label}</div>
            <div className="text-2xl font-semibold tabular-nums">{cell.value}</div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function TimeOverviewCard({ time, expanded }: { time: LearningHubData["time"]; expanded?: boolean }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Timer className="h-4 w-4 text-primary" /> Time Overview
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Average" value={fmtSec(time.avg_seconds)} />
          <Stat label="Fastest" value={fmtSec(time.fastest_seconds)} />
          <Stat label="Slowest" value={fmtSec(time.slowest_seconds)} />
        </div>
        {(expanded || time.by_subject.length > 0) && (
          <div>
            <div className="text-xs font-medium text-muted-foreground mb-2">By subject (avg)</div>
            <div className="space-y-1.5">
              {time.by_subject.length === 0 && (
                <p className="text-sm text-muted-foreground">Not enough data yet.</p>
              )}
              {time.by_subject.map((s) => {
                const max = Math.max(...time.by_subject.map((x) => x.avg_seconds), 1);
                const pct = Math.round((s.avg_seconds / max) * 100);
                return (
                  <div key={s.subject ?? "u"} className="text-sm">
                    <div className="flex items-center justify-between">
                      <span className="truncate">{s.subject || "Unspecified"}</span>
                      <span className="tabular-nums text-muted-foreground">{fmtSec(s.avg_seconds)}</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden mt-0.5">
                      <div className="h-full bg-primary/70" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function TopicListCard({
  title, icon, rows, empty,
}: {
  title: string; icon: React.ReactNode;
  rows: Array<{ subject: string | null; topic: string | null; value: string; tone: "destructive" | "emerald" }>;
  empty: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">{icon} {title}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <ul className="space-y-1.5">
            {rows.map((r, i) => (
              <li key={i} className="flex items-center justify-between gap-2 py-1.5 border-b border-border/40 last:border-0">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{r.topic || r.subject || "Unspecified"}</div>
                  {r.topic && r.subject && <div className="text-xs text-muted-foreground truncate">{r.subject}</div>}
                </div>
                <Badge variant={r.tone === "destructive" ? "destructive" : "secondary"} className="whitespace-nowrap">
                  {r.value}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function ComingSoonGrid() {
  const items = [
    { title: "Coaching", body: "Raman explains why each mistake happened." },
    { title: "Recovery Plan", body: "A daily plan tuned to your weakest concepts." },
    { title: "Learning Insights", body: "Automatic observations across your history." },
    { title: "Readiness Score", body: "Concept · speed · accuracy · consistency." },
    { title: "Concept Mastery", body: "Track mastery of every concept over time." },
  ];
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {items.map((it) => (
        <Card key={it.title} className="border-dashed">
          <CardContent className="p-5">
            <div className="text-xs uppercase tracking-wide text-primary/80 font-medium">Coming soon</div>
            <div className="mt-1 text-base font-semibold">{it.title}</div>
            <div className="text-sm text-muted-foreground mt-1">{it.body}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────── */

type MistakeRow = {
  id: string;
  event_type: string;
  outcome: string | null;
  subject: string | null;
  topic: string | null;
  chapter: string | null;
  difficulty: string | null;
  source: string | null;
  occurred_at: string;
  duration_seconds: number | null;
  confidence: number | null;
  mock_name: string | null;
  question_type: string | null;
  metadata: Record<string, unknown> | null;
};

function MistakeBookPanel() {
  const fetchMB = useServerFn(getMistakeBook);
  const [subject, setSubject] = useState<string>("");
  const [source, setSource] = useState<string>("");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<MistakeRow | null>(null);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["mistake-book", subject, source],
    queryFn: () => fetchMB({ data: { limit: 200, subject: subject || undefined, source: source || undefined } }),
    staleTime: 30_000,
  });

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows as MistakeRow[];
    return (rows as MistakeRow[]).filter((r) => {
      const meta = (r.metadata ?? {}) as { prompt?: string };
      return [r.subject, r.topic, r.chapter, r.mock_name, meta.prompt]
        .filter(Boolean).some((s) => String(s).toLowerCase().includes(needle));
    });
  }, [rows, q]);

  useEffect(() => { if (selected && !filtered.find((r) => r.id === selected.id)) setSelected(null); }, [filtered, selected]);

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-4">
      <Card>
        <CardHeader className="pb-3 space-y-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <XCircle className="h-4 w-4 text-destructive" /> Mistake Book
            <Badge variant="secondary" className="ml-2">{filtered.length}</Badge>
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search questions, topic, subject" value={q} onChange={(e) => setQ(e.target.value)} className="pl-8 h-9" />
            </div>
            <FilterSelect label="Source" value={source} onChange={setSource}
              options={[["", "All"], ["mock", "Mock"], ["quiz", "Quiz"], ["daily", "Daily"], ["pyq", "PYQ"]]} />
            <FilterSelect label="Subject" value={subject} onChange={setSubject}
              options={[["", "All"], ...uniqueSubjects(rows as MistakeRow[]).map((s) => [s, s] as [string, string])]} />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-2">
              {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-14 rounded-md" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No mistakes match these filters. Complete a mock to populate this list.
            </div>
          ) : (
            <ScrollArea className="h-[520px]">
              <ul className="divide-y divide-border/50">
                {filtered.map((r) => {
                  const meta = (r.metadata ?? {}) as { prompt?: string };
                  const isSel = selected?.id === r.id;
                  return (
                    <li key={r.id}>
                      <button
                        onClick={() => setSelected(r)}
                        className={`w-full text-left p-3 hover:bg-accent/40 transition flex gap-3 items-start ${isSel ? "bg-accent/60" : ""}`}
                      >
                        <OutcomeDot outcome={r.outcome ?? r.event_type} />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium truncate">{meta.prompt || r.topic || r.subject || "Question"}</div>
                          <div className="text-xs text-muted-foreground truncate mt-0.5">
                            {[r.subject, r.chapter, r.topic].filter(Boolean).join(" · ") || "Unspecified"}
                          </div>
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {r.difficulty && <Badge variant="outline" className="text-[10px] uppercase">{r.difficulty}</Badge>}
                            {r.source && <Badge variant="secondary" className="text-[10px]">{sourceLabel(r.source)}</Badge>}
                            {typeof r.confidence === "number" && (
                              <Badge variant="outline" className="text-[10px]">conf {(r.confidence * 100).toFixed(0)}%</Badge>
                            )}
                            {r.duration_seconds ? <Badge variant="outline" className="text-[10px]"><Timer className="h-2.5 w-2.5 mr-0.5" />{r.duration_seconds}s</Badge> : null}
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <MistakeDetail row={selected} />
    </div>
  );
}

function MistakeDetail({ row }: { row: MistakeRow | null }) {
  if (!row) {
    return (
      <Card className="hidden lg:block">
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          Select a mistake to see the full question, your answer, and the correct answer.
        </CardContent>
      </Card>
    );
  }
  const meta = (row.metadata ?? {}) as {
    prompt?: string; explanation?: string; student_answer?: unknown; correct_answer?: unknown;
  };
  return (
    <Card className="lg:sticky lg:top-4 h-fit">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <OutcomeDot outcome={row.outcome ?? row.event_type} />
          <CardTitle className="text-base">{row.outcome === "WRONG" ? "Incorrect answer" : row.outcome === "SKIPPED" ? "Skipped" : "Event"}</CardTitle>
        </div>
        <div className="text-xs text-muted-foreground">
          {[row.subject, row.chapter, row.topic].filter(Boolean).join(" · ")}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {meta.prompt && (
          <section>
            <div className="text-xs font-medium text-muted-foreground mb-1">Question</div>
            <div className="whitespace-pre-wrap">{meta.prompt}</div>
          </section>
        )}
        <section className="grid grid-cols-2 gap-3">
          <div>
            <div className="text-xs font-medium text-muted-foreground mb-1">Your answer</div>
            <div className="rounded-md bg-destructive/10 text-destructive px-2.5 py-1.5">{fmtAnswer(meta.student_answer) || "—"}</div>
          </div>
          <div>
            <div className="text-xs font-medium text-muted-foreground mb-1">Correct</div>
            <div className="rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2.5 py-1.5">{fmtAnswer(meta.correct_answer) || "—"}</div>
          </div>
        </section>
        {meta.explanation && (
          <section>
            <div className="text-xs font-medium text-muted-foreground mb-1">Explanation</div>
            <div className="text-muted-foreground whitespace-pre-wrap">{meta.explanation}</div>
          </section>
        )}
        <section className="grid grid-cols-3 gap-2 text-xs">
          <MetaPill label="Time" value={row.duration_seconds ? `${row.duration_seconds}s` : "—"} />
          <MetaPill label="Confidence" value={typeof row.confidence === "number" ? `${Math.round(row.confidence * 100)}%` : "—"} />
          <MetaPill label="Difficulty" value={row.difficulty || "—"} />
          <MetaPill label="Source" value={sourceLabel(row.source ?? "")} />
          <MetaPill label="Attempt" value={row.mock_name || "—"} />
          <MetaPill label="When" value={relTime(row.occurred_at)} />
        </section>
        <div className="pt-2 flex items-center justify-between text-xs text-muted-foreground">
          <span>AI coaching arrives in Phase 3.</span>
          <span className="inline-flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" /> queued</span>
        </div>
      </CardContent>
    </Card>
  );
}

/* ────────────────────────────────────────────────────────────── */

function EmptyState() {
  return (
    <Card className="p-10 text-center border-dashed">
      <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
        <Brain className="h-6 w-6" />
      </div>
      <h2 className="mt-4 text-xl font-semibold">Raman hasn't seen you learn yet</h2>
      <p className="text-muted-foreground mt-1 max-w-md mx-auto">
        Complete your first mock test and every question, mistake, and bookmark will appear here.
      </p>
      <Link to="/ai/mock-tests" className="inline-block mt-4">
        <Button className="gap-2"><Sparkles className="h-4 w-4" /> Start your first mock <ArrowRight className="h-4 w-4" /></Button>
      </Link>
    </Card>
  );
}

/* ────────────────────────────────────────────────────────────── */

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/40 p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function MetaPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border/60 px-2 py-1">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-xs font-medium truncate">{value}</div>
    </div>
  );
}

function FilterSelect({
  label, value, onChange, options,
}: {
  label: string; value: string; onChange: (v: string) => void; options: [string, string][];
}) {
  return (
    <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <Filter className="h-3 w-3" />
      <span className="hidden sm:inline">{label}:</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-md border border-input bg-background px-2 text-sm"
      >
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

function OutcomeDot({ outcome }: { outcome: string }) {
  const map: Record<string, string> = {
    CORRECT: "bg-emerald-500",
    WRONG: "bg-destructive",
    SKIPPED: "bg-muted-foreground",
    HIGH_CONFIDENCE_WRONG: "bg-orange-500",
    LOW_CONFIDENCE: "bg-primary",
    BOOKMARKED: "bg-amber-500",
    SLOW_RESPONSE: "bg-blue-500",
    FAST_RESPONSE: "bg-cyan-500",
    MOCK_COMPLETED: "bg-primary",
  };
  return <span className={`inline-block w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${map[outcome] ?? "bg-muted-foreground"}`} />;
}

/* ============ helpers ============ */

function fmtSec(s: number | null): string {
  if (s === null || s === undefined) return "—";
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60), r = s % 60;
  return r ? `${m}m ${r}s` : `${m}m`;
}

function fmtAnswer(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function relTime(iso: string): string {
  const t = new Date(iso).getTime();
  const diff = Date.now() - t;
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

function formatDay(day: string): string {
  const d = new Date(day + "T00:00:00Z");
  const today = new Date();
  const t = today.toISOString().slice(0, 10);
  if (day === t) return "Today";
  const y = new Date(today); y.setUTCDate(y.getUTCDate() - 1);
  if (day === y.toISOString().slice(0, 10)) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

function sourceLabel(s: string): string {
  const m: Record<string, string> = { mock: "Mock Test", quiz: "Quiz", daily: "Daily Challenge", pyq: "PYQ Practice", other: "Other" };
  return m[s] || (s ? s[0].toUpperCase() + s.slice(1) : "Other");
}

function uniqueSubjects(rows: MistakeRow[]): string[] {
  const s = new Set<string>();
  for (const r of rows) if (r.subject) s.add(r.subject);
  return [...s].sort();
}
