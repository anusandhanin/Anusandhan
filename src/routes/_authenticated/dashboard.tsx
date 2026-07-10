import { createFileRoute, Link } from "@tanstack/react-router";
import { memo, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Flame, Sparkles, Clock, Target, CheckCircle2, Circle, Rocket,
  BookOpen, GraduationCap, PlayCircle, Layers, RefreshCw,
  CalendarCheck, TrendingUp, ArrowRight, Bot, Compass, Plus,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { DailyBriefing } from "@/components/site/daily-briefing";
import { NextBestAction } from "@/components/site/next-best-action";
import { ContinueLearningCard } from "@/components/site/continue-learning-card";
import {
  PageShell, Section, PrimaryActionLink, Disclosure, ListRow, EmptyState,
} from "@/components/ui/page-primitives";
import {
  AppCard, AppMetricCard, AppStatGrid,
} from "@/components/app/ui";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import {
  useLearningEngine, type MissionTask,
} from "@/lib/learning-engine";
import { useLearningTimeline, type ActivityEntry } from "@/lib/learning-continuity";
import { TodaysMission } from "@/components/dashboard/todays-mission";
import { MissionHistory } from "@/components/dashboard/mission-history";
import { ActionableInsights } from "@/components/dashboard/actionable-insights";
import { DailyMissionHero } from "@/components/mission/daily-mission";
import { ContinueInClassroom } from "@/components/home/continue-in-classroom";
import { ExamSurface } from "@/components/home/exam-surface";
import { RamanSurface } from "@/components/home/raman-surface";
import { useSelectedExam } from "@/lib/exam-context";
import { GraduationCap as ExamIcon } from "lucide-react";
import { DesktopDashboard } from "@/components/dashboard/desktop-dashboard";
import { TodayFocusCard } from "@/components/adaptive/today-focus-card";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Today — Anusandhan" }] }),
  component: Dashboard,
});

/* ────────────────────────────── helpers ────────────────────────────── */

function greetingFor(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return "Late night";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 21) return "Good evening";
  return "Good night";
}

function missionTaskDestination(t: MissionTask): string {
  switch (t.type) {
    case "quiz_attempted":
    case "quiz_scored":       return "/quizzes";
    case "flashcard_reviewed":return "/flashcards";
    case "note_created":
    case "note_read":         return "/ai/notes";
    case "pdf_uploaded":      return "/ai/pdf";
    case "mindmap_created":   return "/ai/mind-maps";
    case "infographic_created":return "/ai/infographics";
    case "planner_task_completed": return "/ai/study-planner";
    case "mock_test_attempted":return "/ai/mock-tests";
    case "raman_message":
    case "doubt_solved":      return "/ai/tutor";
    case "bookmark_added":    return "/bookmarks";
    case "revision_session":  return "/ai/smart-flashcards";
    default:                  return "/ai/tutor";
  }
}

function activityIcon(kind: ActivityEntry["kind"]) {
  switch (kind) {
    case "lesson":    return GraduationCap;
    case "notes":     return BookOpen;
    case "flashcards":return Layers;
    case "quiz":
    case "practice":  return Target;
    case "mistakes":  return RefreshCw;
    case "revision":  return RefreshCw;
    case "pdf":       return BookOpen;
    case "mission":   return Rocket;
    case "mindmap":   return Sparkles;
    default:          return CheckCircle2;
  }
}

function activityDestination(a: ActivityEntry): string {
  if (a.context?.to) return a.context.to;
  switch (a.kind) {
    case "notes":     return "/ai/notes";
    case "flashcards":return "/flashcards";
    case "quiz":
    case "practice":  return "/quizzes";
    case "revision":  return "/ai/smart-flashcards";
    case "pdf":       return "/ai/pdf";
    case "mindmap":   return "/ai/mind-maps";
    case "mission":   return "/dashboard";
    case "lesson":    return "/ai/tutor";
    default:          return "/ai/tutor";
  }
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/* ────────────────────────────── page ────────────────────────────── */

function Dashboard() {
  const { user } = useAuth();

  const firstName = user?.user_metadata?.full_name
    ? String(user.user_metadata.full_name).split(" ")[0]
    : user?.email?.split("@")[0] || "there";

  const { stats, mission, recommendations, refresh } = useLearningEngine();
  const timeline = useLearningTimeline();

  const { data: streak } = useQuery({
    queryKey: ["user-streak", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_streaks")
        .select("current_streak, longest_streak")
        .eq("user_id", user!.id)
        .maybeSingle();
      return data ?? { current_streak: 0, longest_streak: 0 };
    },
  });

  const { data: weekAttempts = [] } = useQuery({
    queryKey: ["week-attempts", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    queryFn: async () => {
      const since = new Date();
      since.setDate(since.getDate() - 6);
      const { data } = await supabase
        .from("quiz_attempts")
        .select("correct_count, total_count, created_at")
        .eq("user_id", user!.id)
        .gte("created_at", since.toISOString());
      return data ?? [];
    },
  });

  /* Today's Focus — one dominant recommendation. */
  const missionTasks: MissionTask[] = useMemo(
    () => (mission?.tasks as unknown as MissionTask[]) ?? [],
    [mission?.tasks],
  );
  const { completedCount, missionProgress, firstOpen } = useMemo(() => {
    const done = missionTasks.filter((t) => t.done).length;
    return {
      completedCount: done,
      missionProgress: missionTasks.length ? Math.round((done / missionTasks.length) * 100) : 0,
      firstOpen: missionTasks.find((t) => !t.done),
    };
  }, [missionTasks]);


  const focus = useMemo(() => {
    // Prefer an in-progress mission task (why: continuity of teaching flow).
    if (firstOpen) {
      return {
        topic: firstOpen.label,
        minutes: mission?.estimated_minutes ?? 20,
        reason: completedCount > 0
          ? `You're ${completedCount} of ${missionTasks.length} through today's mission.`
          : `Building on ${stats?.recommended_next_topic ? stats.recommended_next_topic : "your recent lessons"}.`,
        progress: missionProgress,
        to: missionTaskDestination(firstOpen),
        cta: completedCount > 0 ? "Continue learning" : "Start learning",
      };
    }
    // Otherwise fall back to the recommendation engine.
    const topic = stats?.recommended_next_topic
      ?? recommendations?.recommended_quiz?.topic
      ?? recommendations?.recommended_revision?.topic
      ?? null;
    if (topic) {
      return {
        topic: `Learn ${topic}`,
        minutes: recommendations?.recommended_quiz?.minutes ?? 15,
        reason: recommendations?.mentor_advice ?? "Raman picked this as your next best step.",
        progress: 0,
        to: "/ai/tutor",
        cta: "Start learning",
      };
    }
    // Empty state — welcome mission.
    return null;
  }, [firstOpen, completedCount, missionTasks.length, missionProgress, mission?.estimated_minutes, stats?.recommended_next_topic, recommendations]);

  /* Learning snapshot chips. */
  const todaysStudyMin = mission?.estimated_minutes ?? 20;
  const currentSubject = stats?.recommended_next_topic ?? (missionTasks[0]?.label?.split(" ")?.slice(-1)[0] ?? "General");
  const revisionDue = recommendations?.recommended_flashcards?.due ?? 0;
  const revisionMinutes = recommendations?.recommended_revision?.minutes ?? recommendations?.recommended_flashcards?.count ?? 0;

  const { weeklyQ, weeklyAcc } = useMemo(() => {
    const q = weekAttempts.reduce((n, a) => n + (a.total_count ?? 0), 0);
    const c = weekAttempts.reduce((n, a) => n + (a.correct_count ?? 0), 0);
    return { weeklyQ: q, weeklyAcc: q ? Math.round((c / q) * 100) : 0 };
  }, [weekAttempts]);

  /* Recent learning — split into Yesterday / Today. */
  const { today, yest } = useMemo(() => {
    const now = new Date();
    const yesterday = new Date(); yesterday.setDate(now.getDate() - 1);
    return {
      today: timeline.filter((e) => isSameDay(new Date(e.at), now)).slice(0, 4),
      yest: timeline.filter((e) => isSameDay(new Date(e.at), yesterday)).slice(0, 4),
    };
  }, [timeline]);


  /* Ready for revision. */
  const revision = recommendations?.recommended_revision;
  const flashRevision = recommendations?.recommended_flashcards;
  const revisionCta =
    revision?.topic ? `Start revising ${revision.topic}` :
    flashRevision?.count ? `Revise ${flashRevision.count} flashcards` : null;
  const revisionTo = flashRevision ? "/ai/smart-flashcards" : "/ai/notes";

  const isEmpty = !focus && missionTasks.length === 0 && timeline.length === 0;

  const weakTopics = (stats?.weak_topics as string[] | null) ?? [];
  const readiness = Math.round(Number(stats?.exam_readiness ?? 0) * 100);
  const sessions = weekAttempts.length;

  return (
    <AppShell>
      {/* ── Desktop (lg+) — 12-col modular workspace ── */}
      <div className="hidden lg:block">
        <DesktopDashboard
          firstName={firstName}
          greeting={greetingFor()}
          streak={streak?.current_streak ?? 0}
          weeklyQ={weeklyQ}
          weeklyAcc={weeklyAcc}
          sessions={sessions}
          minutesToday={todaysStudyMin}
          weakTopics={weakTopics}
          readiness={readiness}
        />
      </div>

      {/* ── Mobile / tablet (<lg) — original layout, preserved exactly ── */}
      <div className="lg:hidden">
      <PageShell>
        {/* Phase 3.1 — AI Daily Mission is the primary answer to
            "What should I do today?". Composes SIL + Revision + Recommendations. */}
        <DailyMissionHero />

        {/* V7.6 — Adaptive Today's Focus (explainable, mastery-driven) */}
        <TodayFocusCard limit={3} />


        {/* Quiet greeting — no big hero chrome */}
        <div className="pt-1">
          <p className="text-xs uppercase tracking-widest text-muted-foreground font-medium">
            {greetingFor()}, {firstName}
          </p>
          <div className="mt-1 flex items-center justify-between gap-3 flex-wrap">
            <h1 className="font-heading text-2xl sm:text-3xl font-semibold text-foreground">
              Today's focus
            </h1>
            <SelectedExamChip />
          </div>
        </div>

        {/* 1. Today's Mission — the anchor of the intelligent dashboard */}
        {mission ? (
          <TodaysMission
            mission={mission}
            focus={{
              topic: (stats?.recommended_next_topic as string | null) ?? null,
              weakTopics: ((stats?.weak_topics as string[] | null) ?? []),
              momentum: Number(stats?.learning_momentum ?? 0),
            }}
            streak={streak?.current_streak ?? 0}
            firstName={firstName}
            onRefresh={refresh}
          />
        ) : isEmpty ? (
          <WelcomeMission firstName={firstName} />
        ) : focus ? (
          <TodayFocus focus={focus} />
        ) : null}

        {/* 2a. Continue in Classroom — canonical V3 workspace resume */}
        <ContinueInClassroom />

        {/* 2b. Continue Learning — resume where you stopped */}
        <ContinueLearningCard />

        {/* 3. AI Recommendations — Raman's next best action + daily briefing */}
        <NextBestAction />
        <DailyBriefing />

        {/* 4. Exam + Raman surfaces — keep both alive without leaving Home */}
        <div className="grid gap-4 lg:grid-cols-2">
          <ExamSurface />
          <RamanSurface />
        </div>

        {/* 4. Actionable Insights — one line, one action */}
        <ActionableInsights
          stats={stats}
          mission={mission}
          recommendations={recommendations}
          weeklyQ={weeklyQ}
          weeklyAcc={weeklyAcc}
        />

        {/* 5. Upcoming Revision */}
        {(revision?.topic || (flashRevision?.count ?? 0) > 0) && revisionCta && (
          <Section title="Ready for revision">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm text-foreground truncate">
                  {revision?.topic ? `Topic: ${revision.topic}` : `${flashRevision?.count} flashcards due`}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {revisionMinutes ? `~${revisionMinutes} min` : "A quick warm-up will do"}
                </p>
              </div>
              <PrimaryActionLink to={revisionTo} icon={<RefreshCw className="size-4" aria-hidden />}>
                Start revision
              </PrimaryActionLink>
            </div>
          </Section>
        )}

        {/* 6. Weekly Progress */}
        <Section title="This week" action={<Link to="/analytics" className="hover:text-foreground transition-colors">Details</Link>}>
          <AppStatGrid min="9rem" gap="sm">
            <AppMetricCard padding="sm" label="Practice" value={`${weeklyQ}`} hint="questions" icon={<Target className="size-4" aria-hidden />} />
            <AppMetricCard padding="sm" label="Accuracy" value={`${weeklyAcc}%`} hint="on quizzes" icon={<TrendingUp className="size-4" aria-hidden />} />
            <AppMetricCard padding="sm" label="Streak" value={`${streak?.current_streak ?? 0}`} hint="days in a row" icon={<Flame className="size-4" aria-hidden />} />
            <AppMetricCard padding="sm" label="Sessions" value={`${weekAttempts.length}`} hint="this week" icon={<CalendarCheck className="size-4" aria-hidden />} />
          </AppStatGrid>
        </Section>

        {/* 7. Mission History — 7-day consistency strip */}
        <MissionHistory />

        {/* Quiet secondary: start a new chapter */}
        <Section>
          <Link to="/study-hub/new" className="block group">
            <div className="relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br from-primary/10 via-card to-card p-5 hover:border-primary/50 transition-colors">
              <div className="flex items-center gap-4">
                <div className="grid size-12 place-items-center rounded-xl bg-primary text-primary-foreground shrink-0">
                  <Compass className="size-5" aria-hidden />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] uppercase tracking-widest text-primary font-bold">Classroom</div>
                  <div className="font-semibold mt-0.5">Start a new chapter</div>
                  <div className="text-xs text-muted-foreground mt-0.5">Upload a PDF, name a topic, or pick an exam — Anusandhan builds your workspace.</div>
                </div>
                <div className="inline-flex items-center gap-1.5 text-sm text-primary font-medium shrink-0">
                  <Plus className="size-4" aria-hidden />New
                </div>
              </div>
            </div>
          </Link>
        </Section>


        {/* 8. Recent Learning — lightweight timeline */}
        {(today.length > 0 || yest.length > 0) && (
          <Section title="Recent learning" action={<Link to="/timeline" className="hover:text-foreground transition-colors">All</Link>}>
            <div className="space-y-4">
              {yest.length > 0 && <TimelineDay label="Yesterday" entries={yest} />}
              {today.length > 0 && <TimelineDay label="Today" entries={today} />}
            </div>
          </Section>
        )}

        {/* Progressive disclosure — everything else quieted down */}
        <Disclosure label="More" hint="Streak history, insights, tools">
          <div className="space-y-6 pt-2">
            <Section title="Tools">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { to: "/ai/tutor",             label: "Raman Tutor",  icon: Bot },
                  { to: "/ai/notes",             label: "Notes",        icon: BookOpen },
                  { to: "/ai/quiz-studio",       label: "Quiz",         icon: Target },
                  { to: "/ai/flashcards-studio", label: "Flashcards",   icon: Layers },
                  { to: "/ai/mock-tests",        label: "Mock Tests",   icon: GraduationCap },
                  { to: "/ai/study-planner",     label: "Planner",      icon: CalendarCheck },
                ].map((a) => (
                  <Link
                    key={a.to}
                    to={a.to}
                    className="rounded-2xl border border-border/60 bg-card p-4 hover:border-border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <a.icon className="size-4 text-muted-foreground mb-3" aria-hidden />
                    <div className="text-sm font-medium text-foreground">{a.label}</div>
                  </Link>
                ))}
              </div>
            </Section>
          </div>
        </Disclosure>
      </PageShell>
      </div>
    </AppShell>
  );
}

/* ────────────────────────────── sub-components ────────────────────────────── */

const TodayFocus = memo(function TodayFocus({
  focus,
}: {
  focus: { topic: string; minutes: number; reason: string; progress: number; to: string; cta: string };
}) {
  return (
    <section
      aria-labelledby="today-focus-heading"
      className="rounded-3xl border border-border/70 bg-gradient-to-br from-indigo-50 via-card to-violet-50/60 dark:from-indigo-950/40 dark:via-card dark:to-violet-950/30 p-5 sm:p-6 shadow-sm calm-in"
    >
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-300">
        <Rocket className="size-3.5" aria-hidden /> Today's focus
      </div>
      <h2
        id="today-focus-heading"
        className="mt-2 font-heading text-2xl sm:text-3xl font-extrabold text-foreground leading-tight text-balance"
      >
        {focus.topic}
      </h2>

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] sm:flex sm:flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Clock className="size-4" aria-hidden /> ~{focus.minutes} min
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="size-4" aria-hidden /> Why: <span className="text-foreground/80">{focus.reason}</span>
        </span>
      </div>

      {focus.progress > 0 && (
        <div className="mt-4 flex items-center gap-3">
          <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden" aria-hidden>
            <div
              className="h-full rounded-full bg-foreground motion-safe:transition-all motion-safe:duration-500"
              style={{ width: `${focus.progress}%` }}
            />
          </div>
          <span className="text-xs text-muted-foreground tabular-nums shrink-0">{focus.progress}%</span>
        </div>
      )}

      <div className="mt-5">
        <PrimaryActionLink to={focus.to} size="lg" icon={<PlayCircle className="size-4" aria-hidden />}>
          {focus.cta}
        </PrimaryActionLink>
      </div>
    </section>
  );
});

const WelcomeMission = memo(function WelcomeMission({ firstName }: { firstName: string }) {
  return (
    <section className="rounded-3xl border border-border/70 bg-gradient-to-br from-indigo-50 via-card to-violet-50/60 dark:from-indigo-950/40 dark:via-card dark:to-violet-950/30 p-6 shadow-sm">
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-300">
        <Rocket className="size-3.5" aria-hidden /> Welcome mission
      </div>
      <h2 className="mt-2 font-heading text-2xl sm:text-3xl font-extrabold leading-tight">
        Meet Raman & start your first lesson
      </h2>
      <p className="mt-2 text-sm text-muted-foreground max-w-md">
        Hi {firstName} — pick your first topic with Raman and I'll build the rest of your desk from what
        we learn together.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <PrimaryActionLink to="/ai/tutor" size="lg" icon={<PlayCircle className="size-4" aria-hidden />}>
          Start with Raman
        </PrimaryActionLink>
        <Link
          to="/onboarding"
          className="inline-flex items-center gap-1.5 h-11 px-4 rounded-xl text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Redo setup <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
});

const Snapshot = memo(function Snapshot({
  streak, subject, lesson, weeklyAcc, weeklyQ, revisionDue, minutesToday,
}: {
  streak: number; subject: string; lesson: string;
  weeklyAcc: number; weeklyQ: number; revisionDue: number; minutesToday: number;
}) {
  const chips: { label: string; value: string; icon: React.ReactNode }[] = [
    { label: "Streak",   value: `${streak}d`,               icon: <Flame className="size-3.5" aria-hidden /> },
    { label: "Subject",  value: subject,                    icon: <BookOpen className="size-3.5" aria-hidden /> },
    { label: "Lesson",   value: lesson,                     icon: <GraduationCap className="size-3.5" aria-hidden /> },
    { label: "Week",     value: weeklyQ ? `${weeklyAcc}%` : "—", icon: <TrendingUp className="size-3.5" aria-hidden /> },
    { label: "Revision", value: revisionDue ? `${revisionDue} due` : "None due", icon: <RefreshCw className="size-3.5" aria-hidden /> },
    { label: "Today",    value: `~${minutesToday}m`,        icon: <Clock className="size-3.5" aria-hidden /> },
  ];
  return (
    <section aria-label="Learning snapshot" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
      {chips.map((c) => (
        <div key={c.label} className="rounded-xl border border-border/60 bg-card px-3 py-2.5 min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-muted-foreground">
            {c.icon}<span>{c.label}</span>
          </div>
          <div className="mt-1 text-sm font-semibold text-foreground truncate" title={c.value}>
            {c.value}
          </div>
        </div>
      ))}
    </section>
  );
});

const MissionPanel = memo(function MissionPanel({
  title, tasks, progress, completedCount, minutes,
}: {
  title: string; tasks: MissionTask[]; progress: number; completedCount: number; minutes: number | null;
}) {
  return (
    <Section
      title="Today's mission"
      action={
        <span className="tabular-nums text-muted-foreground">
          {completedCount}/{tasks.length}
          {minutes ? <> · ~{minutes} min</> : null}
        </span>
      }
    >
      <div className="mb-3 text-sm font-medium text-foreground">{title}</div>
      <div className="mb-4 h-1.5 bg-muted rounded-full overflow-hidden" aria-hidden>
        <div
          className="h-full bg-foreground rounded-full motion-safe:transition-all motion-safe:duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>
      <ul className="space-y-1.5">
        {tasks.slice(0, 5).map((t) => {
          const dest = missionTaskDestination(t);
          return (
            <li key={t.id}>
              <Link
                to={dest}
                className="flex items-start gap-2.5 rounded-lg -mx-1 px-1 py-1 text-sm hover:bg-muted/60 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t.done ? (
                  <CheckCircle2 className="size-4 mt-0.5 shrink-0 text-success" aria-hidden />
                ) : (
                  <Circle className="size-4 mt-0.5 shrink-0 text-muted-foreground/50" aria-hidden />
                )}
                <span className={`min-w-0 ${t.done ? "line-through text-muted-foreground" : "text-foreground"}`}>
                  {t.label}
                  {t.target > 1 && (
                    <span className="text-muted-foreground"> ({t.progress}/{t.target})</span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Section>
  );
});

const RamanNote = memo(function RamanNote({ text }: { text: string }) {
  return (
    <section
      aria-label="Raman's recommendation"
      className="rounded-2xl border border-border/70 bg-card p-4 flex gap-3"
    >
      <div className="size-9 shrink-0 rounded-2xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white grid place-items-center shadow-sm" aria-hidden>
        <GraduationCap className="size-4" />
      </div>
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground">Raman says</div>
        <p className="mt-1 text-sm text-foreground leading-relaxed">{text}</p>
      </div>
    </section>
  );
});

const TimelineDay = memo(function TimelineDay({ label, entries }: { label: string; entries: ActivityEntry[] }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground mb-1.5">{label}</div>
      <ul className="divide-y divide-border/60">
        {entries.map((e) => {
          const Icon = activityIcon(e.kind);
          return (
            <li key={e.id}>
              <ListRow
                to={activityDestination(e)}
                icon={<Icon className="size-4" aria-hidden />}
                title={e.title}
                meta={e.context?.topic ?? e.context?.subject ?? e.kind}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
});

const Stat = memo(function Stat({
  label, value, sub, icon,
}: {
  label: string; value: string; sub?: string; icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-3">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon}<span>{label}</span>
      </div>
      <div className="mt-1 font-heading text-xl font-semibold tabular-nums text-foreground">{value}</div>
      {sub && <div className="text-[11px] text-muted-foreground mt-0.5">{sub}</div>}
    </div>
  );
});

const SelectedExamChip = memo(function SelectedExamChip() {
  const { exam } = useSelectedExam();
  if (!exam) {
    return (
      <Link
        to="/exam-studio"
        className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-border/60 px-3 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:border-foreground/40 motion-safe:transition-colors"
      >
        <ExamIcon className="size-3" aria-hidden /> Choose your exam
      </Link>
    );
  }
  return (
    <Link
      to="/exam-studio/$exam"
      params={{ exam: exam.slug }}
      className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 border border-primary/30 px-3 py-1 text-[11px] font-semibold text-primary hover:bg-primary/15 motion-safe:transition-colors"
    >
      <ExamIcon className="size-3" aria-hidden /> Preparing for {exam.short_name ?? exam.name}
    </Link>
  );
});

// EmptyState import kept so the module continues to compile if future
// variants need it without pulling a new dependency.
export const _internal = { EmptyState };
