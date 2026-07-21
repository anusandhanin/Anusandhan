import { createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense, useMemo, type ComponentType, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import {
  Brain,
  Sparkles,
  Target,
  StickyNote,
  FileText,
  MessageSquare,
  ArrowRight,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import {
  getLearningHub,
  type LearningHubData,
} from "@/lib/learning-engine.functions";
import { Button } from "@/components/ui/button";
import { SkeletonHero, SkeletonCard, SkeletonStat } from "@/components/ui/skeletons/premium";
import { useAuth } from "@/lib/auth";

// Always-visible above-the-fold sections stay eager
import { ContinueLearningCard } from "@/features/learning-hub/hero";
import { LearningCommandCenterHero } from "@/components/learning-hub/hero/LearningCommandCenterHero";
import { SmartNextActionSection } from "@/features/learning-hub/next-action";
import { RevisionQueueSection } from "@/features/learning-hub/revision";
import { CrossWorkspaceRecommendations } from "@/features/learning-hub/cross-workspace";
import { MilestoneCelebration } from "@/features/learning-hub/celebrations/milestone";

// Heavy visualizations & below-the-fold sections lazy-load
const RamanIntelligenceSection = lazy(() =>
  import("@/features/learning-hub/raman-intel").then((m) => ({ default: m.RamanIntelligenceSection })),
);
const KnowledgeGraphSection = lazy(() =>
  import("@/features/learning-hub/knowledge-graph").then((m) => ({ default: m.KnowledgeGraphSection })),
);
const LearningJourneySection = lazy(() =>
  import("@/features/learning-hub/journey").then((m) => ({ default: m.LearningJourneySection })),
);
const LearningDnaSection = lazy(() =>
  import("@/features/learning-hub/dna").then((m) => ({ default: m.LearningDnaSection })),
);
const LearningCalendar = lazy(() =>
  import("@/features/learning-hub/heatmap").then((m) => ({ default: m.LearningCalendar })),
);
const LearningTimeline = lazy(() =>
  import("@/features/learning-hub/timeline").then((m) => ({ default: m.LearningTimeline })),
);
const MilestoneInsightsSection = lazy(() =>
  import("@/features/learning-hub/milestones").then((m) => ({ default: m.MilestoneInsightsSection })),
);
const LearningReplaySection = lazy(() =>
  import("@/features/learning-hub/replay").then((m) => ({ default: m.LearningReplaySection })),
);
const CollectionsSection = lazy(() =>
  import("@/features/learning-hub/collections").then((m) => ({ default: m.CollectionsSection })),
);
const LearningVault = lazy(() =>
  import("@/features/learning-hub/vault").then((m) => ({ default: m.LearningVault })),
);
const UniversalLearningSearch = lazy(() =>
  import("@/features/learning-hub/search").then((m) => ({ default: m.UniversalLearningSearch })),
);
const AchievementShelf = lazy(() =>
  import("@/features/learning-hub/achievements").then((m) => ({ default: m.AchievementShelf })),
);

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
        <div className="mx-auto max-w-md p-10 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-full bg-destructive/10 text-destructive grid place-items-center">
            <Brain className="h-6 w-6" aria-hidden />
          </div>
          <div className="text-lg font-semibold">Couldn't load your Learning Hub</div>
          <div className="text-sm text-muted-foreground">{error.message}</div>
          <Button onClick={reset}>Try again</Button>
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
        <main
          aria-label="Learning Hub"
          className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-10"
        >
          {isLoading || !data ? (
            <HubSkeleton />
          ) : data.overview.total_events === 0 ? (
            <FirstTimeEmptyState name={displayName} />
          ) : (
            <HubBody name={displayName} data={data} />
          )}
        </main>
      </PageCanvas>
    </AppShell>
  );
}

/* ---------- Motion primitives (single motion language) ---------- */

function useHubMotion() {
  const reduce = useReducedMotion();
  const container: Variants = reduce
    ? { hidden: {}, show: {} }
    : {
        hidden: {},
        show: { transition: { staggerChildren: 0.06, delayChildren: 0.02 } },
      };
  const item: Variants = reduce
    ? { hidden: { opacity: 1 }, show: { opacity: 1 } }
    : {
        hidden: { opacity: 0, y: 12 },
        show: {
          opacity: 1,
          y: 0,
          transition: { type: "spring", stiffness: 220, damping: 26, mass: 0.9 },
        },
      };
  return { container, item };
}

/* ---------- Section shell (unified rhythm) ---------- */

function Section({
  id,
  title,
  hint,
  children,
  variants,
  actions,
}: {
  id?: string;
  title?: string;
  hint?: string;
  children: ReactNode;
  variants?: Variants;
  actions?: ReactNode;
}) {
  return (
    <motion.section
      id={id}
      variants={variants}
      className="scroll-mt-24"
      aria-labelledby={title ? `${id ?? title}-heading` : undefined}
    >
      {title && (
        <header className="mb-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h2
              id={`${id ?? title}-heading`}
              className="text-xl sm:text-2xl font-semibold tracking-tight"
            >
              {title}
            </h2>
            {hint && (
              <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
            )}
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </header>
      )}
      {children}
    </motion.section>
  );
}

function SectionFallback({ label }: { label: string }) {
  return <SkeletonCard className="h-56" aria-label={`Loading ${label}`} />;
}

function Lazy({ label, children }: { label: string; children: ReactNode }) {
  return <Suspense fallback={<SectionFallback label={label} />}>{children}</Suspense>;
}

/* ---------- Body ---------- */

function HubBody({ name, data }: { name: string; data: LearningHubData }) {
  const { container, item } = useHubMotion();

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

  const heatmapDays = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of data.timeline) map[t.day] = (map[t.day] ?? 0) + t.count;
    return map;
  }, [data.timeline]);

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="space-y-10 sm:space-y-14"
    >
      <MilestoneCelebration data={data} />

      {/* Context */}
      <Section variants={item}>
        <LearningCommandCenterHero name={name} data={data} />
      </Section>

      {/* What should I do now? — merged from Next Action + Continue + Cross-workspace */}
      <Section
        variants={item}
        id="now"
        title="Right now"
        hint="Your single next best step, plus what to continue."
      >
        <div className="space-y-4">
          <SmartNextActionSection data={data} />
          <ContinueLearningCard data={data} />
          <CrossWorkspaceRecommendations data={data} />
        </div>
      </Section>

      {/* What must I review? */}
      <Section
        variants={item}
        id="review"
        title="Ready to review"
        hint="Concepts your memory is about to forget."
      >
        <RevisionQueueSection data={data} />
      </Section>

      {/* What do I know? — Knowledge Graph + Journey together */}
      <Section
        variants={item}
        id="know"
        title="What you know"
        hint="Your knowledge graph and the journey through it."
      >
        <div className="space-y-6">
          <Lazy label="knowledge graph">
            <KnowledgeGraphSection data={data} />
          </Lazy>
          <Lazy label="learning journey">
            <LearningJourneySection data={data} />
          </Lazy>
        </div>
      </Section>

      {/* How I learn — DNA absorbs Confidence Matrix visually */}
      <Section
        variants={item}
        id="dna"
        title="How you learn"
        hint="Your archetype, confidence and patterns."
      >
        <Lazy label="learning DNA">
          <LearningDnaSection data={data} />
        </Lazy>
      </Section>

      {/* How I've improved — Milestones + Replay + Achievements grouped */}
      <Section
        variants={item}
        id="progress"
        title="How you've improved"
        hint="Milestones, replay and achievements."
      >
        <div className="space-y-6">
          <Lazy label="milestones">
            <MilestoneInsightsSection data={data} />
          </Lazy>
          <Lazy label="replay">
            <LearningReplaySection data={data} />
          </Lazy>
          <Lazy label="achievements">
            <AchievementShelf data={data} />
          </Lazy>
        </div>
      </Section>

      {/* Observations — one Raman voice */}
      <Section variants={item} id="insights">
        <Lazy label="insights">
          <RamanIntelligenceSection data={data} />
        </Lazy>
      </Section>

      {/* Where is everything — Vault + Collections + Search */}
      <Section
        variants={item}
        id="library"
        title="Your library"
        hint="Everything you've created, organized and searchable."
      >
        <div className="space-y-6">
          <Lazy label="search">
            <UniversalLearningSearch />
          </Lazy>
          <Lazy label="collections">
            <CollectionsSection />
          </Lazy>
          <Lazy label="vault">
            <LearningVault />
          </Lazy>
        </div>
      </Section>

      {/* Activity — calendar + timeline share the same question */}
      <Section
        variants={item}
        id="activity"
        title="Activity"
        hint="A year of study at a glance."
      >
        <div className="space-y-6">
          <Lazy label="study calendar">
            <LearningCalendar days={heatmapDays} title="Study activity · last 365 days" />
          </Lazy>
          <Lazy label="timeline">
            <LearningTimeline events={timelineEvents} />
          </Lazy>
        </div>
      </Section>
    </motion.div>
  );
}

/* ---------- Loading skeleton (shimmer, not spinner) ---------- */

function HubSkeleton() {
  return (
    <div className="space-y-10" role="status" aria-label="Loading Learning Hub">
      <SkeletonHero />
      <div className="grid gap-3 sm:grid-cols-3">
        <SkeletonStat />
        <SkeletonStat />
        <SkeletonStat />
      </div>
      <SkeletonCard className="h-36" />
      <div className="grid gap-4 sm:grid-cols-2">
        <SkeletonCard className="h-72" />
        <SkeletonCard className="h-72" />
      </div>
      <SkeletonCard className="h-64" />
    </div>
  );
}

/* ---------- First-time empty state ---------- */

function FirstTimeEmptyState({ name }: { name: string }) {
  const suggestions: Array<{
    to: string;
    title: string;
    body: string;
    icon: ComponentType<{ className?: string }>;
  }> = [
    {
      to: "/ai/mock-tests",
      title: "Take your first mock",
      body: "The fastest way to seed your Learning Hub.",
      icon: Target,
    },
    {
      to: "/notes/workspace",
      title: "Generate notes",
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
    <div className="space-y-10">
      <div className="rounded-3xl bg-gradient-to-br from-primary/[0.07] via-background to-background p-10 sm:p-14 text-center">
        <div className="mx-auto w-14 h-14 rounded-full bg-primary/10 text-primary grid place-items-center">
          <Sparkles className="h-7 w-7" aria-hidden />
        </div>
        <h1 className="mt-6 text-3xl sm:text-4xl font-semibold tracking-tight">
          Hey {name}, this is your Learning Hub
        </h1>
        <p className="mt-3 text-muted-foreground max-w-lg mx-auto">
          Every question you solve, note you create and mock you take will
          appear here — a growing memory of everything you've learned.
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Pick a starting point below and your hub will come alive.
        </p>
      </div>

      <motion.div
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } } }}
        initial="hidden"
        animate="show"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {suggestions.map((s) => (
          <motion.div
            key={s.to}
            variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } } }}
          >
            <Link
              to={s.to}
              className="group block rounded-2xl bg-card/60 p-5 ring-1 ring-border/50 hover:ring-primary/40 hover:bg-card transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary hover:-translate-y-0.5 will-change-transform"
            >
              <s.icon className="h-5 w-5 text-primary" />
              <div className="mt-3 font-semibold">{s.title}</div>
              <div className="mt-1 text-sm text-muted-foreground">{s.body}</div>
              <div className="mt-3 inline-flex items-center gap-1 text-xs text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                Open <ArrowRight className="h-3 w-3" aria-hidden />
              </div>
            </Link>
          </motion.div>
        ))}
      </motion.div>
    </div>
  );
}
