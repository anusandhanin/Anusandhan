import { memo, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  Flame, Target, TrendingUp, Clock, Sparkles, RefreshCw, PlayCircle,
  MessageCircle, ArrowRight, Bot, BookOpen, Layers, GraduationCap,
  Bell, StickyNote, Newspaper, BarChart3, ChevronRight,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { WorkspaceCard, KpiCard, SmartEmpty } from "@/components/workspace/card";
import { DailyMissionHero } from "@/components/mission/daily-mission";
import { ContinueInClassroom } from "@/components/home/continue-in-classroom";
import { ExamSurface } from "@/components/home/exam-surface";
import { NextBestAction } from "@/components/site/next-best-action";
import { DailyBriefing } from "@/components/site/daily-briefing";
import { MissionHistory } from "@/components/dashboard/mission-history";
import { ActionableInsights } from "@/components/dashboard/actionable-insights";
import { useSelectedExam } from "@/lib/exam-context";

/* ─────────────── Reusable Card primitive ─────────────── */

type CardProps = {
  title?: string;
  eyebrow?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
  padded?: boolean;
  children: ReactNode;
};

export const WorkspaceCard = memo(function WorkspaceCard({
  title, eyebrow, icon: Icon, action, className, padded = true, children,
}: CardProps) {
  return (
    <section
      className={cn(
        "group relative rounded-2xl border border-border/60 bg-card/80 backdrop-blur-sm",
        "shadow-[0_1px_0_rgba(0,0,0,0.02)] transition-all duration-200",
        "hover:border-border hover:shadow-md hover:-translate-y-0.5",
        "focus-within:ring-2 focus-within:ring-ring/40",
        className,
      )}
    >
      {(title || eyebrow || action) && (
        <header className="flex items-center gap-2 px-4 pt-3.5 pb-2">
          <div className="min-w-0 flex-1">
            {eyebrow ? (
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                {Icon ? <Icon className="size-3" aria-hidden /> : null}
                {eyebrow}
              </div>
            ) : null}
            {title ? (
              <h3 className="mt-0.5 text-[13px] font-semibold text-foreground truncate">{title}</h3>
            ) : null}
          </div>
          {action}
        </header>
      )}
      <div className={cn(padded ? "px-4 pb-4" : "")}>{children}</div>
    </section>
  );
});

/* ─────────────── Animated counter ─────────────── */

function useAnimatedCount(value: number, duration = 700) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf: number;
    const start = performance.now();
    const from = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      setN(Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return n;
}

/* ─────────────── KPI card ─────────────── */

type KpiProps = {
  label: string;
  value: number;
  suffix?: string;
  icon: LucideIcon;
  trend?: number;
  tint?: "brand" | "flame" | "green" | "violet";
  tooltip?: string;
};

const TINT: Record<NonNullable<KpiProps["tint"]>, string> = {
  brand: "text-brand bg-brand-soft",
  flame: "text-amber-600 dark:text-amber-300 bg-amber-100/70 dark:bg-amber-900/30",
  green: "text-emerald-600 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-900/30",
  violet: "text-violet-600 dark:text-violet-300 bg-violet-100/70 dark:bg-violet-900/30",
};

export const KpiCard = memo(function KpiCard({
  label, value, suffix, icon: Icon, trend, tint = "brand", tooltip,
}: KpiProps) {
  const n = useAnimatedCount(value);
  return (
    <div
      title={tooltip}
      className="group relative overflow-hidden rounded-2xl border border-border/60 bg-card/80 p-3.5 transition-all duration-200 hover:border-border hover:shadow-md hover:-translate-y-0.5"
    >
      <div className="flex items-center gap-2">
        <div className={cn("grid size-8 place-items-center rounded-xl", TINT[tint])}>
          <Icon className="size-4" aria-hidden />
        </div>
        <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground truncate">
          {label}
        </div>
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className="font-heading text-2xl font-bold tabular-nums text-foreground">{n}</span>
        {suffix ? <span className="text-xs font-semibold text-muted-foreground">{suffix}</span> : null}
      </div>
      {typeof trend === "number" ? (
        <div className={cn(
          "mt-1 inline-flex items-center gap-0.5 text-[10px] font-semibold",
          trend >= 0 ? "text-emerald-600 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300",
        )}>
          <TrendingUp className={cn("size-3", trend < 0 && "rotate-180")} aria-hidden />
          {trend >= 0 ? "+" : ""}{trend}%
        </div>
      ) : null}
      {/* mini viz */}
      <div className="pointer-events-none absolute -bottom-2 -right-2 h-10 w-24 opacity-30 group-hover:opacity-60 transition-opacity">
        <MiniSpark seed={value} />
      </div>
    </div>
  );
});

function MiniSpark({ seed }: { seed: number }) {
  // Deterministic mini sparkline — no external data needed.
  const pts = Array.from({ length: 12 }, (_, i) => {
    const y = 20 - ((Math.sin(i * 0.9 + (seed % 7)) + 1) / 2) * 16;
    return `${i * 8},${y.toFixed(1)}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 96 24" className="h-full w-full">
      <polyline fill="none" stroke="currentColor" strokeWidth="1.4" points={pts} className="text-brand" />
    </svg>
  );
}

/* ─────────────── Hero row ─────────────── */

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

/* ─────────────── Empty-state helper ─────────────── */

function SmartEmpty({ title, hint, to, cta }: { title: string; hint: string; to?: string; cta?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border/70 bg-muted/20 px-3 py-4 text-center">
      <div className="text-[12px] font-semibold text-foreground">{title}</div>
      <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>
      {to && cta ? (
        <Link
          to={to}
          className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline"
        >
          {cta} <ArrowRight className="size-3" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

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
      <ul className="space-y-1.5">
        {topics.slice(0, 5).map((t, i) => (
          <li key={t}>
            <Link
              to="/ai/tutor"
              className="group flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-background/60 px-2.5 py-2 text-[12px] hover:border-border hover:bg-muted/50 transition"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="grid size-5 place-items-center rounded-md bg-rose-100/70 dark:bg-rose-900/30 text-[10px] font-bold text-rose-600 dark:text-rose-300 shrink-0">
                  {i + 1}
                </span>
                <span className="truncate font-medium text-foreground">{t}</span>
              </div>
              <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-semibold text-brand opacity-0 group-hover:opacity-100 transition">
                Practise <ChevronRight className="size-3" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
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
        to="/ai/notes"
        cta="New note"
      />
    </WorkspaceCard>
  );
});

const QuickToolsCard = memo(function QuickToolsCard() {
  const items = [
    { to: "/ai/tutor", icon: Bot, label: "Tutor" },
    { to: "/ai/notes", icon: BookOpen, label: "Notes" },
    { to: "/ai/quiz-studio", icon: Target, label: "Quiz" },
    { to: "/ai/flashcards-studio", icon: Layers, label: "Cards" },
    { to: "/ai/mock-tests", icon: GraduationCap, label: "Mock" },
    { to: "/planner", icon: Clock, label: "Planner" },
  ];
  return (
    <WorkspaceCard title="Quick Tools" eyebrow="Launch" icon={Sparkles}>
      <div className="grid grid-cols-3 gap-1.5">
        {items.map((a) => (
          <Link
            key={a.to}
            to={a.to}
            className="flex flex-col items-center gap-1 rounded-lg border border-border/60 bg-background/60 px-2 py-2.5 text-[11px] font-semibold text-foreground/90 hover:border-border hover:bg-muted transition"
          >
            <a.icon className="size-4 text-muted-foreground" aria-hidden />
            {a.label}
          </Link>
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
  return (
    <div className="animate-fade-in">
      <HeroBar firstName={firstName} greeting={greeting} />

      {/* 12-col grid — cards resize by span at 12 columns on xl, 6 on lg */}
      <div className="grid grid-cols-12 gap-4">
        {/* Row 1 — Hero mission (full width) */}
        <div className="col-span-12">
          <WorkspaceCard padded={false} className="overflow-hidden">
            <div className="p-4">
              <DailyMissionHero />
            </div>
          </WorkspaceCard>
        </div>

        {/* Row 2 — KPI strip (4 across) */}
        <div className="col-span-12 grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard label="Readiness" value={readiness} suffix="%" icon={BarChart3} tint="brand" trend={readiness ? +2 : undefined} tooltip="Estimated exam readiness" />
          <KpiCard label="Streak" value={streak} suffix="days" icon={Flame} tint="flame" tooltip="Current daily streak" />
          <KpiCard label="Weekly Study" value={sessions} suffix="sessions" icon={Clock} tint="violet" tooltip="Sessions this week" />
          <KpiCard label="Accuracy" value={weeklyAcc} suffix="%" icon={Target} tint="green" trend={weeklyQ ? +5 : undefined} tooltip="Accuracy on quizzes this week" />
        </div>

        {/* Row 3 — Continue Learning (8) + Upcoming Exams (4) */}
        <div className="col-span-12 xl:col-span-8">
          <WorkspaceCard title="Continue Learning" eyebrow="Resume" icon={PlayCircle} padded={false}>
            <div className="p-3">
              <ContinueInClassroom />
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
