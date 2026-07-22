// Classroom Dashboard — Learning OS workspace.
// Premium redesign: warm greeting, continue-learning CTA, mission,
// quick actions, recent, AI recommendations, stats, planner.
// UI-only redesign. Routes / APIs / schema untouched.

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Brain,
  Calendar,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  Flame,
  GraduationCap,
  Layers,
  Lightbulb,
  MessageCircleQuestion,
  Network,
  NotebookPen,
  Play,
  Sparkles,
  Target,
  TrendingUp,
  Wand2,
  type LucideIcon,
} from "lucide-react";

import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { loadTopicIndex } from "@/lib/study-hub";
import { useStudyHubs } from "@/lib/study-hubs";
import { getLastChapter } from "@/lib/classroom-context";
import { CelebrationOverlay } from "@/components/classroom/classroom-intelligence";
import {
  readStudyFeatureActivity,
  getStudyFeature,
  type StudyFeatureSlug,
} from "@/components/classroom/study-feature-workspace";
import {
  readTimeline,
  type TimelineEntry,
} from "@/components/classroom/study-session-bar";
import { ClassroomShowcase } from "@/components/classroom/classroom-showcase";
import { useRestoreScroll } from "@/hooks/use-restore-scroll";

export const Route = createFileRoute("/_authenticated/classroom/")({
  head: () => ({
    meta: [
      { title: "Classroom — Anusandhan" },
      { name: "description", content: "Your premium learning workspace — continue where you left off, complete today's mission, and track weekly progress." },
      { property: "og:title", content: "Classroom — Anusandhan" },
      { property: "og:description", content: "Your premium learning workspace." },
    ],
  }),
  component: ClassroomDashboard,
});

// ─── helpers ──────────────────────────────────────────────────────────
function partOfDay(d = new Date()) {
  const h = d.getHours();
  if (h < 12) return "Morning";
  if (h < 17) return "Afternoon";
  return "Evening";
}

const MOTIVATIONS = [
  "Small steps, every day. That's how mastery is built.",
  "Consistency beats intensity. Show up today.",
  "The chapter you finish today is the confidence you carry tomorrow.",
  "One focused hour is worth three distracted ones.",
  "Your future self is watching. Make them proud.",
];
function motivationFor(day = new Date()) {
  return MOTIVATIONS[day.getDay() % MOTIVATIONS.length];
}

function relativeTime(ts?: number) {
  if (!ts) return "";
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? "yesterday" : `${d}d ago`;
}

// ─── component ────────────────────────────────────────────────────────
function ClassroomDashboard() {
  const { user } = useAuth();
  useRestoreScroll("classroom.dashboard", { target: "window" });
  const uid = user?.id ?? "";

  const displayName = useMemo(() => {
    const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
    const raw =
      (typeof meta.full_name === "string" && meta.full_name) ||
      (typeof meta.name === "string" && meta.name) ||
      user?.email?.split("@")[0] ||
      "";
    return String(raw).split(" ")[0] || "Learner";
  }, [user]);

  useStudyHubs();
  const last = useMemo(() => getLastChapter(), []);

  const { data: subjects } = useQuery({
    queryKey: ["classroom-subject-index", uid],
    queryFn: () => loadTopicIndex(uid),
    enabled: !!uid,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  const weakTopics = useMemo(() => {
    const groups = subjects ?? [];
    return groups
      .flatMap((g) => g.topics)
      .filter((t) => (t.mastery ?? t.avgAccuracy ?? 1) < 0.6)
      .sort(
        (a, b) =>
          (a.mastery ?? a.avgAccuracy ?? 0) - (b.mastery ?? b.avgAccuracy ?? 0),
      )
      .slice(0, 3);
  }, [subjects]);

  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [activityMap, setActivityMap] = useState<
    Partial<Record<StudyFeatureSlug, { visits?: number; lastOpenedAt?: number }>>
  >({});
  useEffect(() => {
    const sync = () => {
      setTimeline(readTimeline());
      setActivityMap(readStudyFeatureActivity());
    };
    sync();
    window.addEventListener("anusandhan:study-session", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("anusandhan:study-session", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const weekStats = useMemo(() => {
    const now = Date.now();
    const weekAgo = now - 7 * 86_400_000;
    const week = timeline.filter((t) => (t.ts ?? 0) >= weekAgo);
    const days = new Set(week.map((t) => new Date(t.ts ?? 0).toDateString()));
    const todayKey = new Date().toDateString();
    const today = week.filter((t) => new Date(t.ts ?? 0).toDateString() === todayKey);
    // Streak — consecutive days ending today with any activity
    let streak = 0;
    for (let i = 0; i < 30; i++) {
      const key = new Date(now - i * 86_400_000).toDateString();
      if (timeline.some((t) => new Date(t.ts ?? 0).toDateString() === key)) streak++;
      else if (i > 0) break;
      else if (i === 0) {
        // today missing but yesterday counts still
        continue;
      }
    }
    return {
      sessions: week.length,
      days: days.size,
      today: today.length,
      streak,
      studyMinutes: today.length * 12,
      weekMinutes: week.length * 12,
    };
  }, [timeline]);

  // Today's mission derived from actual activity today
  const mission = useMemo(() => {
    const todayKey = new Date().toDateString();
    const done = (slugs: StudyFeatureSlug[]) =>
      slugs.some((s) => {
        const ts = activityMap[s]?.lastOpenedAt;
        return ts ? new Date(ts).toDateString() === todayKey : false;
      });
    return [
      { key: "read", label: "Read a chapter", icon: BookOpen, done: done(["pdf"]) || !!last, to: last?.slug ? `/classroom/${last.slug}` : "/exam-hub" },
      { key: "quiz", label: "Practice a quiz", icon: Target, done: done(["quiz"]), to: "/classroom/features/quiz" },
      { key: "cards", label: "Review flashcards", icon: Layers, done: done(["flashcards"]), to: "/classroom/features/flashcards" },
      { key: "revise", label: "Revise weak topics", icon: Sparkles, done: done(["mind-maps", "infographics"]), to: "/classroom/features/mind-maps" },
    ];
  }, [activityMap, last]);

  const completed = mission.filter((m) => m.done).length;
  const missionPct = Math.round((completed / mission.length) * 100);

  const quickActions: Array<{
    label: string;
    to: string;
    icon: LucideIcon;
    tint: string;
    ring: string;
  }> = [
    { label: "Open Reader", to: "/classroom/features/pdf", icon: BookOpen, tint: "from-amber-50 to-orange-50", ring: "text-amber-600 bg-amber-100" },
    { label: "Take Notes", to: "/notes", icon: NotebookPen, tint: "from-emerald-50 to-teal-50", ring: "text-emerald-600 bg-emerald-100" },
    { label: "Generate Flashcards", to: "/classroom/features/flashcards", icon: Layers, tint: "from-sky-50 to-blue-50", ring: "text-sky-600 bg-sky-100" },
    { label: "Practice Quiz", to: "/classroom/features/quiz", icon: Target, tint: "from-rose-50 to-pink-50", ring: "text-rose-600 bg-rose-100" },
    { label: "Mind Map", to: "/classroom/features/mind-maps", icon: Network, tint: "from-violet-50 to-purple-50", ring: "text-violet-600 bg-violet-100" },
    { label: "Ask Raman", to: "/ask-raman", icon: MessageCircleQuestion, tint: "from-indigo-50 to-blue-50", ring: "text-indigo-600 bg-indigo-100" },
    { label: "Study Planner", to: "/raman/planner", icon: Calendar, tint: "from-lime-50 to-emerald-50", ring: "text-lime-700 bg-lime-100" },
    { label: "Scan Question", to: "/ask-raman", icon: Camera, tint: "from-fuchsia-50 to-pink-50", ring: "text-fuchsia-600 bg-fuchsia-100" },
  ];

  // Recent learning items
  const recent = useMemo(() => {
    return timeline.slice(0, 8).map((t) => {
      const f = getStudyFeature(t.slug as StudyFeatureSlug);
      return {
        id: `${t.slug}-${t.ts}`,
        label: f?.label ?? t.slug,
        icon: f?.icon ?? BookOpen,
        when: relativeTime(t.ts),
        to: f ? `/classroom/features/${f.slug}` : "/classroom",
      };
    });
  }, [timeline]);

  const remainingMinutes = last ? 20 : 15;

  return (
    <AppShell>
      <div className="-mx-4 sm:-mx-6 lg:-mx-8 -my-4 sm:-my-6 min-h-[calc(100dvh-4rem)] bg-gradient-to-b from-[hsl(38_45%_98%)] via-background to-background">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10 sm:space-y-14">

          {/* ── 1. Greeting ─────────────────────────────────────── */}
          <section aria-label="Greeting">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="min-w-0">
                <p className="text-sm font-medium text-muted-foreground">
                  Good {partOfDay()}, ready to learn?
                </p>
                <h1 className="mt-1 text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
                  Hi {displayName} 👋
                </h1>
                <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
                  {motivationFor()}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <StatChip
                  icon={Flame}
                  label="Streak"
                  value={`${weekStats.streak} day${weekStats.streak === 1 ? "" : "s"}`}
                  tint="text-orange-600 bg-orange-100"
                />
                <StatChip
                  icon={Target}
                  label="Today's goal"
                  value={`${completed}/${mission.length} tasks`}
                  tint="text-emerald-600 bg-emerald-100"
                />
                <StatChip
                  icon={Clock}
                  label="Studied"
                  value={`${weekStats.studyMinutes}m`}
                  tint="text-sky-600 bg-sky-100"
                />
              </div>
            </div>
          </section>

          {/* ── 1b. Classroom Showcase ──────────────────────────── */}
          <ClassroomShowcase />

          {/* ── 2. Continue Learning ────────────────────────────── */}
          <section aria-label="Continue learning">
            <SectionHeader eyebrow="Pick up where you left off" title="Continue Learning" />
            <div className="mt-5 relative overflow-hidden rounded-3xl border border-border/60 bg-card shadow-[0_1px_0_rgba(0,0,0,0.02),0_20px_50px_-30px_rgba(0,0,0,0.15)]">
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/[0.06] via-transparent to-transparent" />
              <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
              <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-[1fr_auto] lg:items-center">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                    <Play className="size-3.5" aria-hidden />
                    {last ? "Last opened chapter" : "Start your first chapter"}
                  </div>
                  <h3 className="mt-4 text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                    {last?.label ?? "Open your notebook"}
                  </h3>
                  <p className="mt-2 text-[15px] text-muted-foreground">
                    {last
                      ? "Resume reading, notes, and practice from your last workspace."
                      : "Choose a chapter to unlock reader, notes, and practice."}
                  </p>

                  <div className="mt-5 flex items-center gap-6 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-2">
                      <TrendingUp className="size-4 text-emerald-600" aria-hidden />
                      {last ? "58% complete" : "Just getting started"}
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <Clock className="size-4" aria-hidden />
                      ~{remainingMinutes} min remaining
                    </span>
                  </div>

                  <div className="mt-4 h-2 w-full max-w-md overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-primary/70 transition-[width] duration-700"
                      style={{ width: last ? "58%" : "6%" }}
                    />
                  </div>

                  <div className="mt-7">
                    <Link
                      to={last?.slug ? "/classroom/$chapter" : "/exam-hub"}
                      params={last?.slug ? { chapter: last.slug } : undefined}
                      className="inline-flex h-12 items-center gap-2 rounded-full bg-foreground px-7 text-[15px] font-semibold text-background transition-transform hover:scale-[1.02] active:scale-[0.99]"
                    >
                      {last ? "Continue Studying" : "Choose a chapter"}
                      <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  </div>
                </div>

                <div className="hidden lg:flex h-40 w-40 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 to-primary/[0.03] ring-1 ring-primary/10">
                  <GraduationCap className="size-20 text-primary/70" aria-hidden />
                </div>
              </div>
            </div>
          </section>

          {/* ── 3. Today's Mission ──────────────────────────────── */}
          <section aria-label="Today's mission">
            <SectionHeader
              eyebrow="Today's mission"
              title="Four small wins away from mastery"
              trailing={
                <div className="flex items-center gap-3">
                  <ProgressRing pct={missionPct} />
                  <span className="text-sm font-medium text-muted-foreground">
                    {completed}/{mission.length} done
                  </span>
                </div>
              }
            />
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {mission.map((m) => (
                <Link
                  key={m.key}
                  to={m.to}
                  className={[
                    "group relative overflow-hidden rounded-2xl border p-5 transition-all",
                    m.done
                      ? "border-emerald-200 bg-emerald-50/60"
                      : "border-border/60 bg-card hover:-translate-y-0.5 hover:shadow-lg",
                  ].join(" ")}
                >
                  <div className="flex items-start justify-between">
                    <div
                      className={[
                        "grid size-11 place-items-center rounded-xl transition-colors",
                        m.done ? "bg-emerald-100 text-emerald-700" : "bg-muted text-foreground",
                      ].join(" ")}
                    >
                      <m.icon className="size-5" aria-hidden />
                    </div>
                    <CheckCircle2
                      className={[
                        "size-5 transition-all duration-500",
                        m.done ? "text-emerald-600 scale-100 opacity-100" : "scale-75 opacity-0",
                      ].join(" ")}
                      aria-hidden
                    />
                  </div>
                  <p className="mt-4 text-[15px] font-medium text-foreground">{m.label}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {m.done ? "Completed today" : "Tap to begin"}
                  </p>
                </Link>
              ))}
            </div>
          </section>

          {/* ── 4. Quick Actions ────────────────────────────────── */}
          <section aria-label="Quick actions">
            <SectionHeader eyebrow="Quick actions" title="Jump straight into a workspace" />
            <div className="mt-5 grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
              {quickActions.map((a) => (
                <Link
                  key={a.label}
                  to={a.to}
                  className={`group relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br ${a.tint} p-4 sm:p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg`}
                >
                  <div className={`grid size-10 place-items-center rounded-xl ${a.ring}`}>
                    <a.icon className="size-5" aria-hidden />
                  </div>
                  <p className="mt-4 text-[14px] font-semibold text-foreground">{a.label}</p>
                  <ArrowRight
                    className="absolute right-4 top-4 size-4 text-foreground/40 transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </Link>
              ))}
            </div>
          </section>

          {/* ── 5. Recent Learning ──────────────────────────────── */}
          <section aria-label="Recent learning">
            <SectionHeader eyebrow="Recent" title="Recently opened" />
            {recent.length > 0 ? (
              <div className="mt-5 -mx-4 sm:mx-0 flex gap-3 overflow-x-auto px-4 sm:px-0 pb-2 [scrollbar-width:thin]">
                {recent.map((r) => (
                  <Link
                    key={r.id}
                    to={r.to}
                    className="group shrink-0 w-[220px] rounded-2xl border border-border/60 bg-card p-4 transition-all hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="grid size-10 place-items-center rounded-xl bg-muted text-foreground">
                      <r.icon className="size-5" aria-hidden />
                    </div>
                    <p className="mt-3 text-sm font-medium text-foreground line-clamp-2">{r.label}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{r.when}</p>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyRow icon={ClipboardList} label="Your recent chapters, notes and quizzes will appear here." />
            )}
          </section>

          {/* ── 6. AI Recommendations ───────────────────────────── */}
          <section aria-label="AI recommendations">
            <SectionHeader
              eyebrow="Raman recommends"
              title="What to study next"
              trailing={
                <Link to="/ask-raman" className="text-sm font-medium text-primary hover:underline inline-flex items-center gap-1">
                  Ask Raman <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              }
            />
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <RecCard
                tone="from-indigo-50 to-white"
                accent="text-indigo-600 bg-indigo-100"
                icon={Play}
                title={last ? `Continue ${last.label}` : "Start your first chapter"}
                body={last ? "You're 58% through. Finish the next section — it's 12 minutes." : "Pick a chapter from Exam Hub to begin."}
                to={last?.slug ? `/classroom/${last.slug}` : "/exam-hub"}
                cta={last ? "Resume" : "Browse chapters"}
              />
              <RecCard
                tone="from-rose-50 to-white"
                accent="text-rose-600 bg-rose-100"
                icon={Lightbulb}
                title={weakTopics[0] ? `Revise: ${weakTopics[0].label}` : "Build a revision plan"}
                body={weakTopics[0] ? "Mastery is under 60%. A short revision now protects your recall." : "Once you've studied a few topics, weak areas surface here."}
                to={weakTopics[0] ? `/classroom/${encodeURIComponent(weakTopics[0].key)}` : "/raman/planner"}
                cta={weakTopics[0] ? "Revise now" : "Plan a session"}
              />
              <RecCard
                tone="from-amber-50 to-white"
                accent="text-amber-700 bg-amber-100"
                icon={Brain}
                title={weakTopics[1] ? `Weak topic: ${weakTopics[1].label}` : "Practice a quiz"}
                body={weakTopics[1] ? "Try five recall questions to lift accuracy quickly." : "A short quiz cements today's reading."}
                to={weakTopics[1] ? `/classroom/${encodeURIComponent(weakTopics[1].key)}` : "/classroom/features/quiz"}
                cta="Practice"
              />
              <RecCard
                tone="from-emerald-50 to-white"
                accent="text-emerald-700 bg-emerald-100"
                icon={Wand2}
                title="Generate a suggested quiz"
                body="Raman will build a 10-question set from your recent chapters."
                to="/classroom/features/quiz"
                cta="Generate quiz"
              />
            </div>
          </section>

          {/* ── 7. Statistics ───────────────────────────────────── */}
          <section aria-label="Learning statistics">
            <SectionHeader eyebrow="Statistics" title="Your week at a glance" />
            <div className="mt-5 grid gap-4 grid-cols-2 lg:grid-cols-5">
              <StatCard label="Today" value={`${weekStats.studyMinutes}m`} caption="focused time" icon={Clock} tint="text-sky-600" />
              <StatCard label="This week" value={`${weekStats.weekMinutes}m`} caption={`${weekStats.sessions} sessions`} icon={TrendingUp} tint="text-emerald-600" />
              <StatCard label="Completion" value={`${missionPct}%`} caption="today's mission" icon={Target} tint="text-rose-600" />
              <StatCard label="Streak" value={`${weekStats.streak}d`} caption="keep it alive" icon={Flame} tint="text-orange-600" />
              <StatCard label="Subjects" value={`${(subjects ?? []).length}`} caption="in your library" icon={BookOpen} tint="text-violet-600" />
            </div>
            <div className="mt-5 rounded-2xl border border-border/60 bg-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-sm font-medium text-foreground">Weekly progress</p>
                <p className="text-xs text-muted-foreground">{weekStats.days}/7 active days</p>
              </div>
              <WeeklyBars timeline={timeline} />
            </div>
          </section>

          {/* ── 8. Upcoming Study Planner ───────────────────────── */}
          <section aria-label="Study planner">
            <SectionHeader
              eyebrow="Planner"
              title="Upcoming schedule"
              trailing={
                <Link to="/raman/planner" className="text-sm font-medium text-primary hover:underline inline-flex items-center gap-1">
                  Open planner <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              }
            />
            <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <PlannerCard title="Today" subtitle={last ? `Finish ${last.label}` : "Plan a session"} icon={Calendar} tone="from-primary/10 to-transparent" />
              <PlannerCard title="Tomorrow" subtitle="Practice quiz · 20 min" icon={Target} tone="from-sky-100 to-transparent" />
              <PlannerCard title="Revision" subtitle={weakTopics[0]?.label ?? "Weak topics await"} icon={Sparkles} tone="from-rose-100 to-transparent" />
              <PlannerCard title="Deadlines" subtitle="No deadlines this week" icon={ClipboardList} tone="from-amber-100 to-transparent" />
            </div>
          </section>
        </div>
      </div>
      <CelebrationOverlay />
    </AppShell>
  );
}

// ─── small building blocks ─────────────────────────────────────────────

function SectionHeader({
  eyebrow,
  title,
  trailing,
}: {
  eyebrow: string;
  title: string;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{eyebrow}</p>
        <h2 className="mt-1 text-xl sm:text-2xl font-semibold tracking-tight text-foreground">{title}</h2>
      </div>
      {trailing}
    </div>
  );
}

function StatChip({
  icon: Icon,
  label,
  value,
  tint,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  tint: string;
}) {
  return (
    <div className="inline-flex items-center gap-2.5 rounded-full border border-border/60 bg-card px-3.5 py-2 shadow-sm">
      <span className={`grid size-7 place-items-center rounded-full ${tint}`}>
        <Icon className="size-3.5" aria-hidden />
      </span>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm font-semibold text-foreground">{value}</span>
    </div>
  );
}

function ProgressRing({ pct }: { pct: number }) {
  const size = 44;
  const stroke = 4;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, pct));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="fill-none stroke-muted" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        strokeWidth={stroke}
        strokeLinecap="round"
        className="fill-none stroke-primary transition-[stroke-dashoffset] duration-700"
        strokeDasharray={c}
        strokeDashoffset={c - (c * clamped) / 100}
      />
      <text
        x="50%"
        y="50%"
        dominantBaseline="central"
        textAnchor="middle"
        transform={`rotate(90 ${size / 2} ${size / 2})`}
        className="fill-foreground text-[10px] font-semibold"
      >
        {clamped}%
      </text>
    </svg>
  );
}

function RecCard({
  tone,
  accent,
  icon: Icon,
  title,
  body,
  to,
  cta,
}: {
  tone: string;
  accent: string;
  icon: LucideIcon;
  title: string;
  body: string;
  to: string;
  cta: string;
}) {
  return (
    <div className={`group relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br ${tone} p-5`}>
      <div className={`grid size-10 place-items-center rounded-xl ${accent}`}>
        <Icon className="size-5" aria-hidden />
      </div>
      <p className="mt-4 text-[15px] font-semibold text-foreground">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{body}</p>
      <Link
        to={to}
        className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-foreground/80 hover:text-foreground"
      >
        {cta} <ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </div>
  );
}

function StatCard({
  label,
  value,
  caption,
  icon: Icon,
  tint,
}: {
  label: string;
  value: string;
  caption: string;
  icon: LucideIcon;
  tint: string;
}) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <Icon className={`size-4 ${tint}`} aria-hidden />
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{caption}</p>
    </div>
  );
}

function WeeklyBars({ timeline }: { timeline: TimelineEntry[] }) {
  const now = new Date();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() - (6 - i));
    return d;
  });
  const counts = days.map((d) => {
    const key = d.toDateString();
    return timeline.filter((t) => new Date(t.ts ?? 0).toDateString() === key).length;
  });
  const max = Math.max(1, ...counts);
  const labels = ["S", "M", "T", "W", "T", "F", "S"];
  return (
    <div className="flex items-end justify-between gap-2 h-32">
      {days.map((d, i) => {
        const h = Math.max(6, (counts[i] / max) * 100);
        const isToday = d.toDateString() === now.toDateString();
        return (
          <div key={i} className="flex flex-1 flex-col items-center gap-2">
            <div className="flex w-full flex-1 items-end">
              <div
                className={[
                  "w-full rounded-t-lg transition-all",
                  isToday ? "bg-gradient-to-t from-primary to-primary/60" : "bg-muted",
                ].join(" ")}
                style={{ height: `${h}%` }}
              />
            </div>
            <span className={`text-[10px] font-medium ${isToday ? "text-primary" : "text-muted-foreground"}`}>
              {labels[d.getDay()]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function PlannerCard({
  title,
  subtitle,
  icon: Icon,
  tone,
}: {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  tone: string;
}) {
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br ${tone} bg-card p-5`}>
      <div className="grid size-10 place-items-center rounded-xl bg-background/70 text-foreground shadow-sm">
        <Icon className="size-5" aria-hidden />
      </div>
      <p className="mt-4 text-xs uppercase tracking-wide text-muted-foreground">{title}</p>
      <p className="mt-1 text-[15px] font-semibold text-foreground">{subtitle}</p>
    </div>
  );
}

function EmptyRow({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <div className="mt-5 flex items-center gap-4 rounded-2xl border border-dashed border-border bg-card/50 p-6 text-sm text-muted-foreground">
      <span className="grid size-10 place-items-center rounded-xl bg-muted text-foreground">
        <Icon className="size-5" aria-hidden />
      </span>
      <p>{label}</p>
    </div>
  );
}
