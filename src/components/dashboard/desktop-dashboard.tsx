import { memo } from "react";
import { Link } from "@tanstack/react-router";
import {
  Flame, Target, TrendingUp, Clock, Sparkles, RefreshCw, PlayCircle,
  MessageCircle, Bot, BookOpen, Layers, GraduationCap,
  Bell, StickyNote, Newspaper, BarChart3,
} from "lucide-react";
import { WorkspaceCard, KpiCard, SmartEmpty } from "@/components/workspace/card";
import {
  QuickActionCard, WeakTopicCard, AIInsightCard, HeroCard,
} from "@/components/cards";
import { DailyMissionHero } from "@/components/mission/daily-mission";
import { ContinueInClassroom } from "@/components/home/continue-in-classroom";
import { ContinueMockTest } from "@/components/home/continue-mock-test";
import { ExamSurface } from "@/components/home/exam-surface";
import { NextBestAction } from "@/components/site/next-best-action";
import { DailyBriefing } from "@/components/site/daily-briefing";
import { MissionHistory } from "@/components/dashboard/mission-history";
import { ActionableInsights } from "@/components/dashboard/actionable-insights";
import { useSelectedExam } from "@/lib/exam-context";

/* ─────────────── Hero bar ─────────────── */

const HeroBar = memo(function HeroBar({
  firstName, greeting,
}: { firstName: string; greeting: string }) {
  const { exam } = useSelectedExam();
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{greeting}</p>
        <h1 className="mt-1 font-heading text-2xl xl:text-3xl font-bold text-foreground">
          {firstName}, here's your workspace
        </h1>
      </div>
      <div className="flex items-center gap-2">
        {exam ? (
          <Link
            to="/exam-studio/$exam"
            params={{ exam: exam.slug }}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 border border-primary/30 px-3 py-1.5 text-[11px] font-semibold text-primary hover:bg-primary/15 transition"
          >
            <GraduationCap className="size-3.5" aria-hidden />
            Preparing for {exam.short_name ?? exam.name}
          </Link>
        ) : (
          <Link
            to="/exam-studio"
            className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-border px-3 py-1.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:border-foreground/40 transition"
          >
            <GraduationCap className="size-3.5" aria-hidden /> Choose your exam
          </Link>
        )}
        <Link
          to="/raman"
          className="inline-flex items-center gap-1.5 rounded-full bg-brand px-3 py-1.5 text-[11px] font-semibold text-brand-foreground hover:bg-brand/90 transition"
        >
          <MessageCircle className="size-3.5" aria-hidden /> Ask Raman
        </Link>
      </div>
    </div>
  );
});




/* ─────────────── Composed cards ─────────────── */

const WeakTopicsCard = memo(function WeakTopicsCard({ topics }: { topics: string[] }) {
  if (!topics.length) {
    return (
      <WorkspaceCard title="Weak Topics" eyebrow="Focus" icon={Target}>
        <SmartEmpty
          title="No weak topics yet"
          hint="Attempt a quiz and Raman will surface your priorities here."
          to="/quizzes"
          cta="Take a quiz"
        />
      </WorkspaceCard>
    );
  }
  return (
    <WorkspaceCard
      title="Weak Topics"
      eyebrow="Focus"
      icon={Target}
      action={
        <Link to="/mistake-book" className="text-[11px] font-semibold text-muted-foreground hover:text-foreground">
          All
        </Link>
      }
    >
      <div className="grid gap-2">
        {topics.slice(0, 5).map((t, i) => (
          <WeakTopicCard
            key={t}
            topic={t}
            subject="General"
            accuracy={Math.max(20, 60 - i * 8)}
            to="/ai/tutor"
          />
        ))}
      </div>
    </WorkspaceCard>
  );
});

const NotificationsCard = memo(function NotificationsCard() {
  return (
    <WorkspaceCard title="Notifications" eyebrow="Inbox" icon={Bell}>
      <SmartEmpty title="You're all caught up" hint="New updates and reminders will appear here." />
    </WorkspaceCard>
  );
});

const CurrentAffairsCard = memo(function CurrentAffairsCard() {
  return (
    <WorkspaceCard title="Current Affairs" eyebrow="Daily" icon={Newspaper}>
      <SmartEmpty
        title="Fresh briefs coming soon"
        hint="Raman will curate exam-relevant news here."
        to="/library"
        cta="Browse library"
      />
    </WorkspaceCard>
  );
});

const RecentNotesCard = memo(function RecentNotesCard() {
  return (
    <WorkspaceCard
      title="Recent Notes"
      eyebrow="Notebook"
      icon={StickyNote}
      action={<Link to="/notes" className="text-[11px] font-semibold text-muted-foreground hover:text-foreground">All</Link>}
    >
      <SmartEmpty
        title="No notes yet"
        hint="Create your first note — Raman will summarise it for you."
        to="/notes/workspace"
        cta="New note"
      />
    </WorkspaceCard>
  );
});

const QuickToolsCard = memo(function QuickToolsCard() {
  const items = [
    { to: "/ai/tutor", icon: Bot, label: "Tutor", tone: "brand" as const, hint: "Ask Raman anything" },
    { to: "/notes/workspace", icon: BookOpen, label: "Notes", tone: "sky" as const, hint: "Summaries & highlights" },
    { to: "/ai/quiz-studio", icon: Target, label: "Quiz", tone: "green" as const, hint: "Practise a topic" },
    { to: "/ai/flashcards-studio", icon: Layers, label: "Cards", tone: "violet" as const, hint: "Spaced revision" },
    { to: "/ai/mock-tests", icon: GraduationCap, label: "Mock", tone: "rose" as const, hint: "Full-length test" },
    { to: "/planner", icon: Clock, label: "Planner", tone: "amber" as const, hint: "Plan your week" },
  ];
  return (
    <WorkspaceCard title="Quick Tools" eyebrow="Launch" icon={Sparkles}>
      <div className="grid gap-2">
        {items.map((a) => (
          <QuickActionCard
            key={a.to}
            to={a.to}
            icon={a.icon}
            label={a.label}
            tone={a.tone}
            hint={a.hint}
          />
        ))}
      </div>
    </WorkspaceCard>
  );
});

/* ─────────────── Public: DesktopDashboard ─────────────── */

export type DesktopDashboardProps = {
  firstName: string;
  greeting: string;
  streak: number;
  weeklyQ: number;
  weeklyAcc: number;
  sessions: number;
  minutesToday: number;
  weakTopics: string[];
  readiness: number;
};

export const DesktopDashboard = memo(function DesktopDashboard({
  firstName, greeting, streak, weeklyQ, weeklyAcc, sessions, minutesToday, weakTopics, readiness,
}: DesktopDashboardProps) {
  const { exam } = useSelectedExam();
  const insightImprovement =
    readiness > 0 ? `+${Math.max(1, Math.round((100 - readiness) * 0.03))}% readiness` : undefined;

  return (
    <div className="animate-fade-in">
      <HeroBar firstName={firstName} greeting={greeting} />

      {/* 12-col grid — cards resize by span at 12 columns on xl, 6 on lg */}
      <div className="grid grid-cols-12 gap-4">
        {/* Row 1 — Hero mission (8) + AI Insight (4) */}
        <div className="col-span-12 xl:col-span-8">
          <HeroCard
            eyebrow={exam ? `Preparing for ${exam.short_name ?? exam.name}` : "Today's mission"}
            title={`${firstName}, here's today's plan`}
            description="A focused mission tailored to your recent activity, weak topics and revision debt."
            tone="brand"
            icon={Sparkles}
            progress={readiness}
            progressLabel="Exam readiness"
          >
            <div className="mt-4">
              <DailyMissionHero />
            </div>
          </HeroCard>
        </div>
        <div className="col-span-12 xl:col-span-4 grid gap-3 content-start">
          <AIInsightCard
            title={weakTopics[0] ? `Practise ${weakTopics[0]} next` : "Warm up with a 5-min quiz"}
            reason={weakTopics[0]
              ? "This topic showed up in your recent mistakes and drags accuracy down."
              : "A short quiz calibrates today's mission and lifts your streak."}
            confidence={weakTopics[0] ? 82 : 68}
            improvement={insightImprovement}
            cta={{ label: weakTopics[0] ? "Start practice" : "Start quiz", to: "/quizzes" }}
          />
          <KpiCard label="Readiness" value={readiness} suffix="%" icon={BarChart3} tint="brand" trend={readiness ? +2 : undefined} tooltip="Estimated exam readiness" />
        </div>

        {/* Row 2 — KPI strip (3 across; readiness lives above) */}
        <div className="col-span-12 grid grid-cols-2 md:grid-cols-3 gap-3">
          <KpiCard label="Streak" value={streak} suffix="days" icon={Flame} tint="flame" tooltip="Current daily streak" />
          <KpiCard label="Weekly Study" value={sessions} suffix="sessions" icon={Clock} tint="violet" tooltip="Sessions this week" />
          <KpiCard label="Accuracy" value={weeklyAcc} suffix="%" icon={Target} tint="green" trend={weeklyQ ? +5 : undefined} tooltip="Accuracy on quizzes this week" />
        </div>

        {/* Row 3 — Continue Learning (8) + Upcoming Exams (4) */}
        <div className="col-span-12 xl:col-span-8">
          <WorkspaceCard title="Continue Learning" eyebrow="Resume" icon={PlayCircle} padded={false}>
            <div className="p-3 space-y-3">
              <ContinueInClassroom />
              <ContinueMockTest />
            </div>
          </WorkspaceCard>
        </div>
        <div className="col-span-12 xl:col-span-4">
          <WorkspaceCard title="Upcoming Exams" eyebrow="Timeline" icon={GraduationCap} padded={false}>
            <div className="p-3">
              <ExamSurface />
            </div>
          </WorkspaceCard>
        </div>

        {/* Row 4 — Weak Topics (6) + AI Recommendations (6) */}
        <div className="col-span-12 lg:col-span-6">
          <WeakTopicsCard topics={weakTopics} />
        </div>
        <div className="col-span-12 lg:col-span-6">
          <WorkspaceCard title="AI Recommendations" eyebrow="Raman" icon={Sparkles} padded={false}>
            <div className="p-3">
              <NextBestAction />
            </div>
          </WorkspaceCard>
        </div>

        {/* Row 5 — Recent Notes (6) + Notifications (6) */}
        <div className="col-span-12 lg:col-span-6">
          <RecentNotesCard />
        </div>
        <div className="col-span-12 lg:col-span-6">
          <NotificationsCard />
        </div>

        {/* Row 6 — Current Affairs (6) + Performance (6) */}
        <div className="col-span-12 lg:col-span-6">
          <CurrentAffairsCard />
        </div>
        <div className="col-span-12 lg:col-span-6">
          <WorkspaceCard title="Performance" eyebrow="Insights" icon={TrendingUp} padded={false}>
            <div className="p-3">
              <ActionableInsights
                stats={null}
                mission={null}
                recommendations={null}
                weeklyQ={weeklyQ}
                weeklyAcc={weeklyAcc}
              />
              <div className="mt-3">
                <MissionHistory />
              </div>
            </div>
          </WorkspaceCard>
        </div>

        {/* Row 7 — Quick tools + Daily briefing */}
        <div className="col-span-12 lg:col-span-4">
          <QuickToolsCard />
        </div>
        <div className="col-span-12 lg:col-span-8">
          <WorkspaceCard title="Daily Briefing" eyebrow="Today" icon={RefreshCw} padded={false}>
            <div className="p-3">
              <DailyBriefing />
            </div>
          </WorkspaceCard>
        </div>
      </div>
    </div>
  );
});
