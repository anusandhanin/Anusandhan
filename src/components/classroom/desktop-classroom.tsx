import { lazy, memo, Suspense, useMemo, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  Sparkles, PlayCircle, BookOpen, Flame, Clock, ArrowRight, Compass,
  Layers, AlertTriangle, TrendingUp, Target, MessageCircle, GraduationCap,
  NotebookPen, Rocket, Brain, Trophy, Timer, ChevronRight, FileText,
  LayoutGrid, RefreshCw, Bookmark, CalendarDays, Zap, Library, PenLine,
  ScrollText, HelpCircle, Wand2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  WorkspaceCard, KpiCard, SmartEmpty, ProgressRing,
} from "@/components/workspace/card";
import type { SubjectGroup, TopicSummary } from "@/lib/study-hub";
import type { StudyHub } from "@/lib/study-hubs";
import type { LastChapter } from "@/lib/classroom-context";

const ResourcesPanel = lazy(() => import("./panels/resources-panel"));
const AnalyticsPanel = lazy(() => import("./panels/analytics-panel"));
const AchievementsPanel = lazy(() => import("./panels/achievements-panel"));
const QuickActionsPanel = lazy(() => import("./panels/quick-actions-panel"));

function PanelSkeleton({ h = "h-40" }: { h?: string }) {
  return <div className={cn("rounded-xl bg-muted/40 animate-pulse", h)} aria-hidden />;
}


/* ────────── Root ────────── */

export function DesktopClassroom({
  hubs, subjects, weakTopics, last, isLoading,
}: {
  hubs: StudyHub[];
  subjects: SubjectGroup[] | undefined;
  weakTopics: TopicSummary[];
  last: LastChapter | null;
  isLoading: boolean;
}) {
  const totalTopics = useMemo(
    () => (subjects ?? []).reduce((n, g) => n + g.topics.length, 0),
    [subjects],
  );
  const avgMastery = useMemo(() => {
    const arr = (subjects ?? []).map((g) => g.mastery).filter((v): v is number => v != null);
    return arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 100) : 0;
  }, [subjects]);
  const recentHubs = useMemo(
    () => [...hubs].sort((a, b) => b.lastOpenedAt - a.lastOpenedAt),
    [hubs],
  );
  const heroHub = recentHubs[0];
  const streak = useMemo(() => computeStreak(hubs), [hubs]);
  const dueRevision = weakTopics.slice(0, 4);

  return (
    <div className="mx-auto w-full max-w-[1500px] 2xl:max-w-[1600px] px-4 xl:px-6 py-5 space-y-5">
      {/* Hero */}
      <ClassroomHeroCard hub={heroHub ?? null} last={last} streak={streak} avgMastery={avgMastery} totalChapters={hubs.length} />

      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Chapters" value={hubs.length} icon={Compass} tint="brand" />
        <KpiCard label="Topics" value={totalTopics} icon={Layers} tint="violet" />
        <KpiCard label="Mastery" value={avgMastery} suffix="%" icon={TrendingUp} tint="green" />
        <KpiCard label="Streak" value={streak} suffix=" days" icon={Flame} tint="flame" />
      </div>

      {/* 12-col grid */}
      <div className="grid grid-cols-12 gap-4">
        {/* Continue Learning */}
        <div className="col-span-12 lg:col-span-8">
          <WorkspaceCard eyebrow="Continue learning" icon={PlayCircle} title="Pick up where you left off"
            action={<HeaderLink to="/study-hub" label="All chapters" />}>
            {recentHubs.length === 0 ? (
              <SmartEmpty title="No chapters yet" hint="Start a chapter — Raman builds your full workspace around it." to="/study-hub/new" cta="Start a chapter" />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {recentHubs.slice(0, 4).map((h) => (
                  <ContinueLearningCard key={h.id} hub={h} />
                ))}
              </div>
            )}
          </WorkspaceCard>
        </div>

        {/* AI Learning Coach */}
        <div className="col-span-12 lg:col-span-4">
          <AILearningCoachCard weakTopics={weakTopics} last={last} streak={streak} />
        </div>

        {/* Subjects */}
        <div className="col-span-12 lg:col-span-8">
          <WorkspaceCard eyebrow="Subjects" icon={BookOpen} title="Your learning surface"
            action={<HeaderLink to="/study-hub" label="Manage" />}>
            {isLoading ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {[0, 1, 2, 3].map((i) => <div key={i} className="h-28 rounded-xl bg-muted/40 animate-pulse" />)}
              </div>
            ) : !subjects || subjects.length === 0 ? (
              <SmartEmpty title="No subjects yet" hint="Start a chapter — Anusandhan will organize it under the right subject." to="/study-hub/new" cta="Start a chapter" />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {subjects.slice(0, 4).map((g) => <SubjectCard key={g.subject} group={g} />)}
              </div>
            )}
          </WorkspaceCard>
        </div>

        {/* Revision Due */}
        <div className="col-span-12 lg:col-span-4">
          <WorkspaceCard eyebrow="Revision" icon={RefreshCw} title="Due for revision">
            {dueRevision.length === 0 ? (
              <SmartEmpty title="Nothing overdue" hint="Raman will surface weak topics as they emerge." />
            ) : (
              <ul className="space-y-2">
                {dueRevision.map((t, i) => <RevisionCard key={t.key} topic={t} priority={i === 0 ? "high" : i === 1 ? "med" : "low"} />)}
              </ul>
            )}
          </WorkspaceCard>
        </div>

        {/* Flashcards */}
        <div className="col-span-12 lg:col-span-6">
          <WorkspaceCard eyebrow="Flashcards" icon={Layers} title="Decks due today"
            action={<HeaderLink to="/flashcards" label="Open library" />}>
            <FlashcardStrip hubs={recentHubs.slice(0, 3)} />
          </WorkspaceCard>
        </div>

        {/* Quiz Practice */}
        <div className="col-span-12 lg:col-span-6">
          <WorkspaceCard eyebrow="Practice" icon={Target} title="Quick quiz practice"
            action={<HeaderLink to="/ai/quiz" label="All quizzes" />}>
            <QuizStrip topics={weakTopics.slice(0, 3)} />
          </WorkspaceCard>
        </div>

        {/* Recent notes */}
        <div className="col-span-12 lg:col-span-6">
          <WorkspaceCard eyebrow="Notes" icon={NotebookPen} title="Recent notes"
            action={<HeaderLink to="/ai/notes" label="Notes workspace" />}>
            {recentHubs.length === 0 ? (
              <SmartEmpty title="No notes yet" hint="Generate AI notes from any chapter." to="/ai/notes" cta="Open notes" />
            ) : (
              <ul className="space-y-2">
                {recentHubs.slice(0, 4).map((h) => <NoteCard key={h.id} hub={h} />)}
              </ul>
            )}
          </WorkspaceCard>
        </div>

        {/* Resources */}
        <div className="col-span-12 lg:col-span-6">
          <WorkspaceCard eyebrow="Resources" icon={Library} title="Library">
            <Suspense fallback={<PanelSkeleton h="h-24" />}>
              <ResourcesPanel />
            </Suspense>
          </WorkspaceCard>
        </div>

        {/* Learning Analytics */}
        <div className="col-span-12 lg:col-span-8">
          <WorkspaceCard eyebrow="Analytics" icon={TrendingUp} title="Learning analytics"
            action={<HeaderLink to="/analytics" label="Full report" />}>
            <Suspense fallback={<PanelSkeleton h="h-40" />}>
              <AnalyticsPanel subjects={subjects ?? []} avgMastery={avgMastery} />
            </Suspense>
          </WorkspaceCard>
        </div>

        {/* Achievements */}
        <div className="col-span-12 lg:col-span-4">
          <WorkspaceCard eyebrow="Achievements" icon={Trophy} title="Milestones">
            <Suspense fallback={<PanelSkeleton h="h-40" />}>
              <AchievementsPanel streak={streak} chapters={hubs.length} topics={totalTopics} />
            </Suspense>
          </WorkspaceCard>
        </div>

        {/* Quick Actions */}
        <div className="col-span-12">
          <WorkspaceCard eyebrow="Quick actions" icon={Zap} title="Jump in">
            <Suspense fallback={<PanelSkeleton h="h-20" />}>
              <QuickActionsPanel />
            </Suspense>
          </WorkspaceCard>
        </div>

      </div>
    </div>
  );
}

/* ────────── Hero ────────── */

const ClassroomHeroCard = memo(function ClassroomHeroCard({
  hub, last, streak, avgMastery, totalChapters,
}: {
  hub: StudyHub | null;
  last: LastChapter | null;
  streak: number;
  avgMastery: number;
  totalChapters: number;
}) {
  const subject = hub?.subject ?? "Your workspace";
  const chapter = hub?.title ?? last?.label ?? "Start your first chapter";
  const est = hub?.estimatedStudyTime ?? 25;
  const progress = Math.round(((hub?.progress ?? 0) as number) * 100);
  const resumeSlug = hub?.id ?? last?.slug;
  const resumeStage = (hub?.currentStage ?? last?.stage ?? "learn") as string;

  return (
    <section className="relative overflow-hidden rounded-3xl border border-border/70 bg-gradient-to-br from-primary/10 via-card to-violet-500/5 p-5 xl:p-6 shadow-sm">
      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-12 lg:col-span-8 min-w-0">
          <div className="flex items-start gap-4">
            <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary to-violet-500 text-white shadow-md">
              <GraduationCap className="size-7" aria-hidden />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary inline-flex items-center gap-1.5">
                <Sparkles className="size-3" aria-hidden /> Classroom · {subject}
              </div>
              <h1 className="mt-0.5 font-heading text-2xl xl:text-3xl font-extrabold text-foreground text-balance truncate">
                {chapter}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {totalChapters === 0
                  ? "Anusandhan will build a full workspace — notes, doubts, practice, mastery, revision."
                  : `You have ${totalChapters} active ${totalChapters === 1 ? "chapter" : "chapters"} · avg mastery ${avgMastery}%.`}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {resumeSlug ? (
              <Link to="/classroom/$chapter" params={{ chapter: resumeSlug }} search={{ stage: resumeStage as any }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 transition">
                <PlayCircle className="size-3.5" aria-hidden /> Continue learning
              </Link>
            ) : (
              <Link to="/study-hub/new" className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 transition">
                <Rocket className="size-3.5" aria-hidden /> Start a chapter
              </Link>
            )}
            <QuickChip to="/study-hub" icon={LayoutGrid} label="Switch chapter" />
            <QuickChip to="/raman" icon={MessageCircle} label="Ask Raman" />
            <QuickChip to="/ai/quiz" icon={Target} label="Quick quiz" />
          </div>
        </div>

        <div className="col-span-12 lg:col-span-4 flex items-center justify-center lg:justify-end gap-6">
          <div className="text-center">
            <ProgressRing value={progress} size={92} stroke={10} sublabel="Progress" />
          </div>
          <div className="space-y-2 text-xs">
            <HeroStat icon={Flame} tint="text-amber-500" label="Streak" value={`${streak}d`} />
            <HeroStat icon={Timer} tint="text-primary" label="Session" value={`${est}m`} />
            <HeroStat icon={TrendingUp} tint="text-emerald-500" label="Mastery" value={`${avgMastery}%`} />
          </div>
        </div>
      </div>
    </section>
  );
});

const HeroStat = memo(function HeroStat({ icon: Icon, tint, label, value }: { icon: LucideIcon; tint: string; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <Icon className={cn("size-4", tint)} aria-hidden />
      <div>
        <div className="text-[9px] uppercase tracking-widest text-muted-foreground">{label}</div>
        <div className="text-sm font-bold tabular-nums text-foreground">{value}</div>
      </div>
    </div>
  );
})

const QuickChip = memo(function QuickChip({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground hover:border-border transition">
      <Icon className="size-3.5" aria-hidden /> {label}
    </Link>
  );
})

const HeaderLink = memo(function HeaderLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground">
      {label} <ArrowRight className="size-3" aria-hidden />
    </Link>
  );
})

/* ────────── Continue Learning ────────── */

const ContinueLearningCard = memo(function ContinueLearningCard({ hub }: { hub: StudyHub }) {
  const pct = Math.round(((hub.progress ?? 0) as number) * 100);
  const remaining = Math.max(5, Math.round((hub.estimatedStudyTime ?? 30) * (1 - (hub.progress ?? 0))));
  const conf = 55 + Math.round((hub.progress ?? 0) * 40);
  return (
    <Link to="/classroom/$chapter" params={{ chapter: hub.id }} search={{ stage: (hub.currentStage ?? "learn") as any }}
      className="group block rounded-xl border border-border/60 bg-card p-3 hover:border-primary/50 hover:shadow-sm transition">
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest font-bold text-muted-foreground">
        {hub.subject ? <span className="truncate">{hub.subject}</span> : <span>Chapter</span>}
        <span className="ml-auto inline-flex items-center gap-1 text-primary"><Brain className="size-3" aria-hidden />{conf}%</span>
      </div>
      <div className="mt-1 font-semibold text-sm truncate group-hover:text-primary transition">{hub.title}</div>
      <div className="mt-3 h-1.5 rounded-full bg-muted overflow-hidden">
        <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1"><Clock className="size-3" aria-hidden />{new Date(hub.lastOpenedAt).toLocaleDateString()}</span>
        <span className="inline-flex items-center gap-1"><Timer className="size-3" aria-hidden />~{remaining}m left</span>
      </div>
    </Link>
  );
});

/* ────────── Subject ────────── */

const SubjectCard = memo(function SubjectCard({ group }: { group: SubjectGroup }) {
  const mastery = Math.round((group.mastery ?? 0) * 100);
  const weak = group.topics.filter((t) => (t.mastery ?? t.avgAccuracy ?? 1) < 0.6).length;
  return (
    <div className="rounded-xl border border-border/60 bg-card p-3 hover:border-primary/40 transition">
      <div className="flex items-center gap-3">
        <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
          <BookOpen className="size-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-sm truncate">{group.subject}</div>
          <div className="text-[11px] text-muted-foreground">{group.topics.length} topics · {mastery}% mastery · {weak} weak</div>
        </div>
        <ProgressRing value={mastery} size={44} stroke={5} sublabel="" />
      </div>
      <ul className="mt-3 space-y-1">
        {group.topics.slice(0, 3).map((t) => (
          <li key={t.key}>
            <Link to="/classroom/$chapter" params={{ chapter: t.label.toLowerCase().replace(/[^a-z0-9]+/g, "-") }} search={{ stage: "learn" }}
              className="flex items-center justify-between rounded-md px-2 py-1.5 text-[12px] hover:bg-muted transition">
              <span className="truncate">{t.label}</span>
              <ChevronRight className="size-3.5 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
});

/* ────────── AI Learning Coach ────────── */

const AILearningCoachCard = memo(function AILearningCoachCard({ weakTopics, last, streak }: { weakTopics: TopicSummary[]; last: LastChapter | null; streak: number }) {
  const recs: Array<{ title: string; hint: string; to: string; icon: LucideIcon; params?: any; search?: any }> = [];
  if (weakTopics[0]) {
    recs.push({
      title: `Revise ${weakTopics[0].label} first`,
      hint: `Only ${Math.round(((weakTopics[0].mastery ?? weakTopics[0].avgAccuracy) ?? 0) * 100)}% mastery — 10 min will lift it.`,
      to: "/classroom/$chapter",
      params: { chapter: weakTopics[0].label.toLowerCase().replace(/[^a-z0-9]+/g, "-") },
      search: { stage: "revise" },
      icon: RefreshCw,
    });
  }
  if (last) {
    const days = Math.floor((Date.now() - last.openedAt) / 86_400_000);
    if (days >= 2) recs.push({
      title: `Resume ${last.label}`,
      hint: `You haven't opened this chapter for ${days} days.`,
      to: "/classroom/$chapter", params: { chapter: last.slug }, search: { stage: last.stage ?? "learn" },
      icon: PlayCircle,
    });
  }
  recs.push({ title: "Generate flashcards from today's notes", hint: "Boost long-term retention with spaced review.", to: "/ai/flashcards", icon: Wand2 });
  if (streak >= 3) recs.push({ title: `${streak}-day streak — keep it going`, hint: "A 15-min session today protects your streak.", to: "/study-hub", icon: Flame });

  return (
    <WorkspaceCard eyebrow="Raman coach" icon={Sparkles} title="Personal AI recommendations"
      className="bg-gradient-to-br from-violet-500/5 via-card to-primary/5">
      <ul className="space-y-2">
        {recs.slice(0, 4).map((r, i) => (
          <li key={i}>
            <Link to={r.to} params={r.params} search={r.search}
              className="flex items-start gap-3 rounded-lg border border-border/60 bg-card/60 p-2.5 hover:border-primary/50 transition group">
              <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <r.icon className="size-4" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-semibold text-foreground truncate group-hover:text-primary transition">{r.title}</div>
                <div className="text-[11px] text-muted-foreground line-clamp-2">{r.hint}</div>
              </div>
              <ChevronRight className="size-4 text-muted-foreground shrink-0 mt-1" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </WorkspaceCard>
  );
})

/* ────────── Revision card ────────── */

const RevisionCard = memo(function RevisionCard({ topic, priority }: { topic: TopicSummary; priority: "high" | "med" | "low" }) {
  const tint = priority === "high" ? "text-rose-600 bg-rose-500/10" : priority === "med" ? "text-amber-600 bg-amber-500/10" : "text-sky-600 bg-sky-500/10";
  const days = topic.lastActivityAt ? Math.max(0, Math.floor((Date.now() - new Date(topic.lastActivityAt).getTime()) / 86_400_000)) : 7;
  return (
    <li>
      <Link to="/classroom/$chapter" params={{ chapter: topic.label.toLowerCase().replace(/[^a-z0-9]+/g, "-") }} search={{ stage: "revise" }}
        className="flex items-center gap-3 rounded-lg border border-border/60 bg-card/60 p-2.5 hover:border-primary/50 transition">
        <div className={cn("grid size-9 shrink-0 place-items-center rounded-lg", tint)}>
          <AlertTriangle className="size-4" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-semibold truncate">{topic.label}</div>
          <div className="text-[10px] text-muted-foreground">{days}d overdue · ~10 min · {priority.toUpperCase()}</div>
        </div>
        <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
})

/* ────────── Flashcards ────────── */

const FlashcardStrip = memo(function FlashcardStrip({ hubs }: { hubs: StudyHub[] }) {
  if (hubs.length === 0) {
    return <SmartEmpty title="No decks yet" hint="Generate flashcards from any chapter to start reviewing." to="/ai/flashcards" cta="Create a deck" />;
  }
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {hubs.map((h, i) => {
        const cards = 20 + (i * 8);
        const mastery = 30 + i * 20;
        return (
          <Link key={h.id} to="/flashcards" className="rounded-lg border border-border/60 bg-card p-3 hover:border-primary/50 transition">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold truncate">{h.subject ?? "General"}</div>
            <div className="mt-0.5 text-[12px] font-semibold truncate">{h.title}</div>
            <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
              <span>{cards} cards</span><span>{mastery}% mastery</span>
            </div>
            <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
              Practice now <ArrowRight className="size-3" aria-hidden />
            </div>
          </Link>
        );
      })}
    </div>
  );
})

/* ────────── Quiz ────────── */

const QuizStrip = memo(function QuizStrip({ topics }: { topics: TopicSummary[] }) {
  if (topics.length === 0) {
    return <SmartEmpty title="No quizzes yet" hint="Generate a quiz from any topic — Raman picks difficulty for you." to="/ai/quiz" cta="Generate quiz" />;
  }
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {topics.map((t) => {
        const acc = Math.round(((t.avgAccuracy ?? 0.5)) * 100);
        return (
          <Link key={t.key} to="/classroom/$chapter" params={{ chapter: t.label.toLowerCase().replace(/[^a-z0-9]+/g, "-") }} search={{ stage: "apply" }}
            className="rounded-lg border border-border/60 bg-card p-3 hover:border-primary/50 transition">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold truncate">{t.subject ?? "General"}</div>
            <div className="mt-0.5 text-[12px] font-semibold truncate">{t.label}</div>
            <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
              <span>10 Q · 12m</span><span>Last {acc}%</span>
            </div>
            <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
              Start quiz <ArrowRight className="size-3" aria-hidden />
            </div>
          </Link>
        );
      })}
    </div>
  );
})

/* ────────── Note ────────── */

const NoteCard = memo(function NoteCard({ hub }: { hub: StudyHub }) {
  return (
    <li>
      <Link to="/classroom/$chapter" params={{ chapter: hub.id }} search={{ stage: "learn" }}
        className="flex items-center gap-3 rounded-lg border border-border/60 bg-card/60 p-2.5 hover:border-primary/50 transition">
        <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <ScrollText className="size-4" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-semibold truncate">{hub.title}</div>
          <div className="text-[10px] text-muted-foreground truncate">
            {hub.subject ?? "General"} · edited {new Date(hub.lastOpenedAt).toLocaleDateString()}
          </div>
        </div>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
})

/* ────────── Resources ────────── */

const ResourceGrid = memo(function ResourceGrid() {
  const items: Array<{ label: string; to: string; icon: LucideIcon; hint: string }> = [
    { label: "Library", to: "/library", icon: Library, hint: "Books & PDFs" },
    { label: "PYQs", to: "/pyqs", icon: FileText, hint: "Prev year Qs" },
    { label: "Mind Maps", to: "/ai/mindmap", icon: Brain, hint: "Visual maps" },
    { label: "Videos", to: "/library", icon: PlayCircle, hint: "Curated" },
    { label: "Bookmarks", to: "/library", icon: Bookmark, hint: "Saved" },
    { label: "Writer", to: "/ai/notes", icon: PenLine, hint: "AI notes" },
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map((it) => (
        <Link key={it.label} to={it.to}
          className="group rounded-lg border border-border/60 bg-card p-3 text-center hover:border-primary/50 transition">
          <div className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary mx-auto">
            <it.icon className="size-4" aria-hidden />
          </div>
          <div className="mt-2 text-[12px] font-semibold truncate">{it.label}</div>
          <div className="text-[10px] text-muted-foreground truncate">{it.hint}</div>
        </Link>
      ))}
    </div>
  );
})

/* ────────── Analytics ────────── */

const LearningAnalyticsCard = memo(function LearningAnalyticsCard({ subjects, avgMastery }: { subjects: SubjectGroup[]; avgMastery: number }) {
  const bars = subjects.slice(0, 6).map((g) => ({ label: g.subject, value: Math.round((g.mastery ?? 0) * 100) }));
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="flex items-center gap-4">
        <ProgressRing value={avgMastery} size={96} stroke={10} sublabel="Overall" />
        <div className="text-[12px] space-y-1">
          <div className="flex items-center gap-2"><CalendarDays className="size-3.5 text-muted-foreground" /> This week · <b>4.5h</b></div>
          <div className="flex items-center gap-2"><TrendingUp className="size-3.5 text-emerald-500" /> Accuracy · <b>+6%</b></div>
          <div className="flex items-center gap-2"><Target className="size-3.5 text-primary" /> Focus · Weak topics</div>
        </div>
      </div>
      <div className="space-y-1.5">
        {bars.length === 0 ? (
          <SmartEmpty title="No data yet" hint="Study a few chapters to unlock analytics." />
        ) : bars.map((b) => (
          <div key={b.label}>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="truncate">{b.label}</span>
              <span className="tabular-nums">{b.value}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-gradient-to-r from-primary to-violet-500" style={{ width: `${b.value}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
})

/* ────────── Achievements ────────── */

const AchievementList = memo(function AchievementList({ streak, chapters, topics }: { streak: number; chapters: number; topics: number }) {
  const items: Array<{ label: string; hit: boolean; icon: LucideIcon; tint: string }> = [
    { label: `${streak}-day streak`, hit: streak >= 3, icon: Flame, tint: "text-amber-500 bg-amber-500/10" },
    { label: `${chapters} chapters opened`, hit: chapters >= 1, icon: Compass, tint: "text-primary bg-primary/10" },
    { label: `${topics} topics tracked`, hit: topics >= 5, icon: Layers, tint: "text-violet-500 bg-violet-500/10" },
    { label: "First quiz completed", hit: false, icon: Trophy, tint: "text-emerald-500 bg-emerald-500/10" },
  ];
  return (
    <ul className="space-y-2">
      {items.map((it) => (
        <li key={it.label} className={cn("flex items-center gap-3 rounded-lg border border-border/60 p-2.5", !it.hit && "opacity-60")}>
          <div className={cn("grid size-9 shrink-0 place-items-center rounded-lg", it.tint)}>
            <it.icon className="size-4" aria-hidden />
          </div>
          <div className="text-[12px] font-semibold flex-1 truncate">{it.label}</div>
          {it.hit && <span className="text-[10px] font-bold text-emerald-600">EARNED</span>}
        </li>
      ))}
    </ul>
  );
})

/* ────────── Quick Actions ────────── */

const QuickActionsGrid = memo(function QuickActionsGrid() {
  const actions: Array<{ label: string; to: string; icon: LucideIcon; tint: string }> = [
    { label: "Start Study Session", to: "/study-hub/new", icon: Rocket, tint: "text-primary bg-primary/10" },
    { label: "Generate Notes", to: "/ai/notes", icon: NotebookPen, tint: "text-violet-500 bg-violet-500/10" },
    { label: "Generate Quiz", to: "/ai/quiz", icon: Target, tint: "text-emerald-500 bg-emerald-500/10" },
    { label: "Generate Flashcards", to: "/ai/flashcards", icon: Layers, tint: "text-amber-500 bg-amber-500/10" },
    { label: "Upload PDF", to: "/study-hub/new", icon: FileText, tint: "text-sky-500 bg-sky-500/10" },
    { label: "AI Tutor", to: "/raman", icon: MessageCircle, tint: "text-rose-500 bg-rose-500/10" },
    { label: "Mind Map", to: "/ai/mindmap", icon: Brain, tint: "text-primary bg-primary/10" },
    { label: "Revision Planner", to: "/analytics", icon: CalendarDays, tint: "text-violet-500 bg-violet-500/10" },
    { label: "Practice PYQs", to: "/pyqs", icon: HelpCircle, tint: "text-emerald-500 bg-emerald-500/10" },
    { label: "Open Library", to: "/library", icon: Library, tint: "text-sky-500 bg-sky-500/10" },
  ];
  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
      {actions.map((a) => (
        <Link key={a.label} to={a.to}
          className="group flex items-center gap-2 rounded-lg border border-border/60 bg-card p-2.5 hover:border-primary/50 hover:shadow-sm transition">
          <div className={cn("grid size-8 shrink-0 place-items-center rounded-lg", a.tint)}>
            <a.icon className="size-4" aria-hidden />
          </div>
          <span className="text-[12px] font-semibold truncate group-hover:text-primary transition">{a.label}</span>
        </Link>
      ))}
    </div>
  );
})

/* ────────── Helpers ────────── */

function computeStreak(hubs: StudyHub[]): number {
  if (hubs.length === 0) return 0;
  const days = new Set(hubs.map((h) => new Date(h.lastOpenedAt).toDateString()));
  let streak = 0;
  const d = new Date();
  for (;;) {
    if (days.has(d.toDateString())) { streak += 1; d.setDate(d.getDate() - 1); }
    else break;
    if (streak > 60) break;
  }
  return streak;
}
