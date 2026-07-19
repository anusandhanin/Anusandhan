import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  Brain,
  Sparkles,
  Target,
  BookOpen,
  StickyNote,
  Clock,
  Flame,
  Star,
  Trophy,
  Bookmark,
  Award,
  FileText,
  MessageSquare,
  Timer,
  ArrowRight,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import {
  getLearningHub,
  type LearningHubData,
} from "@/lib/learning-engine.functions";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth";

import { LearningHero, ContinueLearningCard } from "@/features/learning-hub/hero";
import { SnapshotGrid } from "@/features/learning-hub/snapshot";
import { LearningCalendar } from "@/features/learning-hub/heatmap";
import { LearningTimeline } from "@/features/learning-hub/timeline";
import { ConfidenceMatrix } from "@/features/learning-hub/confidence-matrix";
import { RamanInsights } from "@/features/learning-hub/insights";
import {
  SmartRecommendations,
  WeakAreas,
  RecentCreations,
} from "@/features/learning-hub/recommendations";
import { AchievementShelf } from "@/features/learning-hub/achievements";
import { UniversalLearningSearch } from "@/features/learning-hub/search";
import { LearningVault } from "@/features/learning-hub/vault";
import { KnowledgeGraphSection } from "@/features/learning-hub/knowledge-graph";
import { LearningJourneySection } from "@/features/learning-hub/journey";
import { RevisionQueueSection } from "@/features/learning-hub/revision";
import { LearningDnaSection } from "@/features/learning-hub/dna";
import { RamanIntelligenceSection } from "@/features/learning-hub/raman-intel";
import { SmartNextActionSection } from "@/features/learning-hub/next-action";
import { MilestoneCelebration } from "@/features/learning-hub/celebrations/milestone";
import { CrossWorkspaceRecommendations } from "@/features/learning-hub/cross-workspace";
import { CollectionsSection } from "@/features/learning-hub/collections";
import { LearningReplaySection } from "@/features/learning-hub/replay";
import { MilestoneInsightsSection } from "@/features/learning-hub/milestones";

export const Route = createFileRoute("/_authenticated/learning")({
  head: () => ({
    meta: [
      { title: "Learning Hub — Anusandhan" },
      {
        name: "description",
        content:
          "Everything you've learned, created and mastered — timeline, activity heatmap, insights and next steps.",
      },
    ],
  }),
  component: LearningHubPage,
  errorComponent: ({ error, reset }) => (
    <AppShell>
      <PageCanvas>
        <div className="p-8 text-center space-y-3">
          <div className="text-lg font-semibold">Couldn't load your learning hub</div>
          <div className="text-sm text-muted-foreground">{error.message}</div>
          <Button onClick={reset}>Retry</Button>
        </div>
      </PageCanvas>
    </AppShell>
  ),
});

function LearningHubPage() {
  const { user } = useAuth();
  const fetchHub = useServerFn(getLearningHub);
  const { data, isLoading } = useQuery({
    queryKey: ["learning-hub"],
    queryFn: () => fetchHub(),
    staleTime: 30_000,
  });

  const displayName =
    (user?.user_metadata?.full_name as string | undefined)?.split(" ")[0] ??
    user?.email?.split("@")[0] ??
    "Learner";

  return (
    <AppShell>
      <PageCanvas>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 sm:py-10 space-y-8">
          {isLoading || !data ? (
            <HubSkeleton />
          ) : data.overview.total_events === 0 ? (
            <FirstTimeEmptyState name={displayName} />
          ) : (
            <HubBody name={displayName} data={data} />
          )}
        </div>
      </PageCanvas>
    </AppShell>
  );
}

function HubBody({ name, data }: { name: string; data: LearningHubData }) {
  const snapshot = useMemo(() => {
    const o = data.overview;
    const accuracy = o.questions_attempted
      ? Math.round((o.correct / o.questions_attempted) * 100)
      : 0;
    return [
      { label: "Questions solved", value: o.questions_attempted, icon: Target, tone: "text-primary" },
      { label: "Correct", value: o.correct, icon: Award, tone: "text-emerald-500", hint: `${accuracy}% accuracy` },
      { label: "Concepts touched", value: new Set(data.recent.map((r) => r.topic).filter(Boolean)).size, icon: Brain, tone: "text-purple-500" },
      { label: "Bookmarks", value: o.bookmarked, icon: Bookmark, tone: "text-amber-500" },
      { label: "Current streak", value: `${o.streak_days}d`, icon: Flame, tone: "text-orange-500" },
      { label: "XP earned", value: o.total_events * 10, icon: Star, tone: "text-yellow-500", hint: "10 XP / event" },
      { label: "Level", value: 1 + Math.floor((o.total_events * 10) / 500), icon: Trophy, tone: "text-amber-600" },
      { label: "Chapters engaged", value: new Set(data.recent.map((r) => r.subject).filter(Boolean)).size, icon: BookOpen, tone: "text-blue-500" },
    ];
  }, [data]);

  const heatmapDays = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of data.timeline) map[t.day] = (map[t.day] ?? 0) + t.count;
    return map;
  }, [data.timeline]);

  const timelineEvents = useMemo(
    () =>
      data.recent.map((r) => ({
        id: r.id,
        title: r.topic || r.subject || r.event_type.replace(/_/g, " "),
        subject: r.subject,
        source: r.source,
        outcome: r.outcome,
        occurred_at: r.occurred_at,
      })),
    [data.recent],
  );

  return (
    <>
      <MilestoneCelebration data={data} />

      <LearningHero name={name} data={data} />

      <SmartNextActionSection data={data} />

      <CrossWorkspaceRecommendations data={data} />

      <MilestoneInsightsSection data={data} />

      <LearningReplaySection data={data} />

      <UniversalLearningSearch />

      <RevisionQueueSection data={data} />

      <RamanIntelligenceSection data={data} />

      <ContinueLearningCard data={data} />

      <CollectionsSection />

      <LearningVault />

      <LearningDnaSection data={data} />

      <section className="space-y-3">
        <SectionHeader
          title="Learning snapshot"
          hint="Everything you've built and solved so far."
        />
        <SnapshotGrid items={snapshot} />
      </section>

      <LearningCalendar days={heatmapDays} title="Study activity · last 365 days" />

      <KnowledgeGraphSection data={data} />

      <LearningJourneySection data={data} />

      <RamanInsights data={data} />

      <div className="grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-6">
        <LearningTimeline events={timelineEvents} />
        <ConfidenceMatrix c={data.confidence} />
      </div>

      <WeakAreas data={data} />
      <SmartRecommendations data={data} />
      <RecentCreations />
      <AchievementShelf data={data} />
    </>
  );
}

function SectionHeader({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div>
        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
          {title}
        </h2>
        {hint && (
          <p className="text-sm text-muted-foreground mt-0.5">{hint}</p>
        )}
      </div>
    </div>
  );
}

function HubSkeleton() {
  return (
    <div className="space-y-8">
      <Skeleton className="h-64 rounded-3xl" />
      <Skeleton className="h-24 rounded-2xl" />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {[...Array(8)].map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-52 rounded-2xl" />
      <div className="grid lg:grid-cols-2 gap-6">
        <Skeleton className="h-96 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    </div>
  );
}

function FirstTimeEmptyState({ name }: { name: string }) {
  const suggestions: Array<{
    to: string;
    title: string;
    body: string;
    icon: typeof Sparkles;
  }> = [
    {
      to: "/ai/mock-tests",
      title: "Take your first mock",
      body: "The fastest way to seed your Learning Hub.",
      icon: Target,
    },
    {
      to: "/ai/notes",
      title: "Generate AI notes",
      body: "Turn any topic into a study-ready summary.",
      icon: FileText,
    },
    {
      to: "/ai/smart-flashcards",
      title: "Create flashcards",
      body: "Spaced repetition, powered by Raman.",
      icon: StickyNote,
    },
    {
      to: "/ask-raman",
      title: "Ask Raman a doubt",
      body: "Upload a page or paste a question.",
      icon: MessageSquare,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="rounded-3xl border border-border/60 bg-gradient-to-br from-primary/[0.06] to-background p-8 sm:p-12 text-center">
        <div className="mx-auto w-14 h-14 rounded-full bg-primary/10 text-primary flex items-center justify-center">
          <Brain className="h-7 w-7" />
        </div>
        <h1 className="mt-5 text-3xl sm:text-4xl font-semibold tracking-tight">
          Hey {name}, this is your Learning Hub
        </h1>
        <p className="mt-3 text-muted-foreground max-w-lg mx-auto">
          Every question you solve, note you create and mock you take will
          appear here — a growing memory of everything you've learned.
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Start with any of the workspaces below and your hub will come alive.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {suggestions.map((s) => (
          <Link
            key={s.to}
            to={s.to}
            className="group rounded-2xl border border-border/60 bg-card/60 p-5 hover:border-primary/50 hover:shadow-sm transition-all"
          >
            <s.icon className="h-5 w-5 text-primary" />
            <div className="mt-3 font-semibold">{s.title}</div>
            <div className="text-sm text-muted-foreground mt-1">{s.body}</div>
            <div className="mt-3 inline-flex items-center gap-1 text-xs text-primary opacity-0 group-hover:opacity-100 transition-opacity">
              Open <ArrowRight className="h-3 w-3" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
