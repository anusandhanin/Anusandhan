// Classroom Dashboard — Learning OS workspace.
// Final polish pass: refined type scale, quieter shadows, consistent radii,
// neutralized "template" gradients, focus-visible rings, subtle motion.
// Logic / routes / APIs untouched — presentation only.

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

// Shared, quiet focus ring used on every interactive tile / link.
const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/25 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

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

  const { data: subjects, isLoading: subjectsLoading } = useQuery({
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
    let streak = 0;
    for (let i = 0; i < 30; i++) {
      const key = new Date(now - i * 86_400_000).toDateString();
      if (timeline.some((t) => new Date(t.ts ?? 0).toDateString() === key)) streak++;
      else if (i > 0) break;
      else if (i === 0) {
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

  // Neutralized quick actions — Linear/Notion feel: card surface + a single
  // color accent on the icon dot. No busy pastel gradients across every tile.
  const quickActions: Array<{
    label: string;
    to: string;
    icon: LucideIcon;
    accent: string; // token-friendly text/bg pair for the icon dot
  }> = [
    { label: "Open Reader",        to: "/classroom/features/pdf",        icon: BookOpen,               accent: "text-amber-700 bg-amber-100/70" },
    { label: "Take Notes",         to: "/notes",                          icon: NotebookPen,            accent: "text-emerald-700 bg-emerald-100/70" },
    { label: "Generate Flashcards",to: "/classroom/features/flashcards",  icon: Layers,                 accent: "text-sky-700 bg-sky-100/70" },
    { label: "Practice Quiz",      to: "/classroom/features/quiz",        icon: Target,                 accent: "text-rose-700 bg-rose-100/70" },
    { label: "Mind Map",           to: "/classroom/features/mind-maps",   icon: Network,                accent: "text-violet-700 bg-violet-100/70" },
    { label: "Ask Raman",          to: "/ask-raman",                      icon: MessageCircleQuestion,  accent: "text-indigo-700 bg-indigo-100/70" },
    { label: "Study Planner",      to: "/raman/planner",                  icon: Calendar,               accent: "text-lime-800 bg-lime-100/70" },
    { label: "Scan Question",      to: "/ask-raman",                      icon: Camera,                 accent: "text-fuchsia-700 bg-fuchsia-100/70" },
  ];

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
      <div className="-mx-4 sm:-mx-6 lg:-mx-8 -my-4 sm:-my-6 min-h-[calc(100dvh-4rem)] bg-[hsl(38_40%_98.5%)]">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 pb-20 space-y-14 sm:space-y-16 [font-feature-settings:'ss01','cv11']">

          {/* ── 1. Greeting ─────────────────────────────────────── */}
          <section aria-label="Greeting">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-muted-foreground">
                  Good {partOfDay()}, ready to learn?
                </p>
                <h1 className="mt-2 text-[34px] sm:text-[44px] leading-[1.05] font-semibold -tracking-[0.02em] text-foreground">
                  Hi, {displayName}.
                </h1>
                <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
                  {motivationFor()}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatChip icon={Flame}  label="Streak"      value={`${weekStats.streak} day${weekStats.streak === 1 ? "" : "s"}`} tint="text-orange-600" />
                <StatChip icon={Target} label="Today's goal" value={`${completed}/${mission.length}`} tint="text-emerald-600" />
                <StatChip icon={Clock}  label="Studied"      value={`${weekStats.studyMinutes}m`} tint="text-sky-600" />
              </div>
            </div>
          </section>

          {/* ── 1b. Classroom Showcase ──────────────────────────── */}
          <ClassroomShowcase />

          {/* ── 2. Continue Learning ────────────────────────────── */}
          <section aria-label="Continue learning">
            <SectionHeader eyebrow="Pick up where you left off" title="Continue learning" />
            <div className="mt-6 relative overflow-hidden rounded-2xl border border-border/60 bg-card shadow-[0_1px_0_rgba(0,0,0,0.02),0_12px_36px_-24px_rgba(0,0,0,0.18)]">
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/[0.05] via-transparent to-transparent" />
              <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
              <div className="relative grid gap-8 p-6 sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary">
                    <Play className="size-3" aria-hidden />
                    {last ? "Last opened chapter" : "Start your first chapter"}
                  </div>
                  <h3 className="mt-4 text-[26px] sm:text-[30px] leading-tight font-semibold -tracking-[0.015em] text-foreground">
                    {last?.label ?? "Open your notebook"}
                  </h3>
                  <p className="mt-2 text-[15px] text-muted-foreground">
                    {last
                      ? "Resume reading, notes, and practice from your last workspace."
                      : "Choose a chapter to unlock reader, notes, and practice."}
                  </p>

                  <div className="mt-5 flex items-center gap-5 text-sm text-muted-foreground tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <TrendingUp className="size-4 text-emerald-600" aria-hidden />
                      {last ? "58% complete" : "Just getting started"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="size-4" aria-hidden />
                      ~{remainingMinutes} min remaining
                    </span>
                  </div>

                  <div className="mt-4 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-foreground/85 transition-[width] duration-700 ease-out"
                      style={{ width: last ? "58%" : "6%" }}
                    />
                  </div>

                  <div className="mt-7">
                    <Link
                      to={last?.slug ? "/classroom/$chapter" : "/exam-hub"}
                      params={last?.slug ? { chapter: last.slug } : undefined}
                      className={`inline-flex h-11 items-center gap-2 rounded-full bg-foreground px-6 text-[14px] font-medium text-background transition-colors hover:bg-foreground/90 ${FOCUS_RING}`}
                    >
                      {last ? "Continue studying" : "Choose a chapter"}
                      <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  </div>
                </div>

                <div className="hidden lg:flex h-36 w-36 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 to-primary/[0.02] ring-1 ring-primary/10">
                  <GraduationCap className="size-16 text-primary/70" strokeWidth={1.5} aria-hidden />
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
                  <span className="text-sm font-medium text-muted-foreground tabular-nums">
                    {completed}/{mission.length} done
                  </span>
                </div>
              }
            />
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {mission.map((m) => (
                <Link
                  key={m.key}
                  to={m.to}
                  className={[
                    "group relative overflow-hidden rounded-2xl border p-5 transition-all duration-200",
                    FOCUS_RING,
                    m.done
                      ? "border-emerald-200/70 bg-emerald-50/50"
                      : "border-border/60 bg-card hover:border-foreground/15 hover:shadow-[0_1px_0_rgba(0,0,0,0.02),0_8px_24px_-16px_rgba(0,0,0,0.18)]",
                  ].join(" ")}
                >
                  <div className="flex items-start justify-between">
                    <div
                      className={[
                        "grid size-10 place-items-center rounded-xl transition-colors",
                        m.done ? "bg-emerald-100 text-emerald-700" : "bg-muted text-foreground/80 group-hover:text-foreground",
                      ].join(" ")}
                    >
                      <m.icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
                    </div>
                    <CheckCircle2
                      className={[
                        "size-5 transition-all duration-300",
                        m.done ? "text-emerald-600 scale-100 opacity-100" : "scale-75 opacity-0",
                      ].join(" ")}
                      aria-hidden
                    />
                  </div>
                  <p className="mt-5 text-[14px] font-medium text-foreground">{m.label}</p>
                  <p className="mt-1 text-[12px] text-muted-foreground">
                    {m.done ? "Completed today" : "Tap to begin"}
                  </p>
                </Link>
              ))}
            </div>
          </section>

          {/* ── 4. Quick Actions ────────────────────────────────── */}
          <section aria-label="Quick actions">
            <SectionHeader eyebrow="Quick actions" title="Jump straight into a workspace" />
            <div className="mt-6 grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
              {quickActions.map((a) => (
                <Link
                  key={a.label}
                  to={a.to}
                  className={`group relative rounded-2xl border border-border/60 bg-card p-4 sm:p-5 transition-all duration-200 hover:border-foreground/15 hover:shadow-[0_1px_0_rgba(0,0,0,0.02),0_8px_24px_-16px_rgba(0,0,0,0.18)] ${FOCUS_RING}`}
                >
                  <div className={`grid size-9 place-items-center rounded-xl ${a.accent}`}>
                    <a.icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
                  </div>
                  <p className="mt-4 text-[14px] font-medium text-foreground">{a.label}</p>
                  <ArrowRight
                    className="absolute right-4 top-4 size-4 text-foreground/30 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-foreground/70"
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
              <div className="mt-6 -mx-4 sm:mx-0 flex gap-3 overflow-x-auto px-4 sm:px-0 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden snap-x snap-mandatory">
                {recent.map((r) => (
                  <Link
                    key={r.id}
                    to={r.to}
                    className={`group shrink-0 snap-start w-[220px] rounded-2xl border border-border/60 bg-card p-4 transition-all duration-200 hover:border-foreground/15 hover:shadow-[0_1px_0_rgba(0,0,0,0.02),0_8px_24px_-16px_rgba(0,0,0,0.18)] ${FOCUS_RING}`}
                  >
                    <div className="grid size-9 place-items-center rounded-xl bg-muted text-foreground/80 group-hover:text-foreground">
                      <r.icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
                    </div>
                    <p className="mt-3 text-[13.5px] font-medium text-foreground line-clamp-2">{r.label}</p>
                    <p className="mt-1 text-[11.5px] text-muted-foreground tabular-nums">{r.when}</p>
                  </Link>
                ))}
              </div>
            ) : subjectsLoading ? (
              <div className="mt-6 -mx-4 sm:mx-0 flex gap-3 overflow-hidden px-4 sm:px-0">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="shrink-0 w-[220px] rounded-2xl border border-border/60 bg-card p-4">
                    <div className="size-9 rounded-xl bg-muted animate-pulse" />
                    <div className="mt-3 h-3.5 w-4/5 rounded bg-muted animate-pulse" />
                    <div className="mt-2 h-2.5 w-2/5 rounded bg-muted animate-pulse" />
                  </div>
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
                <Link to="/ask-raman" className={`text-sm font-medium text-foreground/80 hover:text-foreground inline-flex items-center gap-1 rounded-md px-1 py-0.5 ${FOCUS_RING}`}>
                  Ask Raman <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              }
            />
            <div className="mt-6 grid gap-3 md:grid-cols-2">
              <RecCard
                accent="text-indigo-700 bg-indigo-100/70"
                icon={Play}
                title={last ? `Continue ${last.label}` : "Start your first chapter"}
                body={last ? "You're 58% through. Finish the next section — it's 12 minutes." : "Pick a chapter from Exam Hub to begin."}
                to={last?.slug ? `/classroom/${last.slug}` : "/exam-hub"}
                cta={last ? "Resume" : "Browse chapters"}
              />
              <RecCard
                accent="text-rose-700 bg-rose-100/70"
                icon={Lightbulb}
                title={weakTopics[0] ? `Revise: ${weakTopics[0].label}` : "Build a revision plan"}
                body={weakTopics[0] ? "Mastery is under 60%. A short revision now protects your recall." : "Once you've studied a few topics, weak areas surface here."}
                to={weakTopics[0] ? `/classroom/${encodeURIComponent(weakTopics[0].key)}` : "/raman/planner"}
                cta={weakTopics[0] ? "Revise now" : "Plan a session"}
              />
              <RecCard
                accent="text-amber-800 bg-amber-100/70"
                icon={Brain}
                title={weakTopics[1] ? `Weak topic: ${weakTopics[1].label}` : "Practice a quiz"}
                body={weakTopics[1] ? "Try five recall questions to lift accuracy quickly." : "A short quiz cements today's reading."}
                to={weakTopics[1] ? `/classroom/${encodeURIComponent(weakTopics[1].key)}` : "/classroom/features/quiz"}
                cta="Practice"
              />
              <RecCard
                accent="text-emerald-700 bg-emerald-100/70"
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
            <div className="mt-6 grid gap-3 grid-cols-2 lg:grid-cols-5">
              <StatCard label="Today"      value={`${weekStats.studyMinutes}m`} caption="focused time"   icon={Clock}      tint="text-sky-600" />
              <StatCard label="This week"  value={`${weekStats.weekMinutes}m`}  caption={`${weekStats.sessions} sessions`} icon={TrendingUp} tint="text-emerald-600" />
              <StatCard label="Completion" value={`${missionPct}%`}             caption="today's mission" icon={Target}    tint="text-rose-600" />
              <StatCard label="Streak"     value={`${weekStats.streak}d`}       caption="keep it alive"   icon={Flame}     tint="text-orange-600" />
              <StatCard label="Subjects"   value={`${(subjects ?? []).length}`} caption="in your library" icon={BookOpen}  tint="text-violet-600" />
            </div>
            <div className="mt-3 rounded-2xl border border-border/60 bg-card p-5">
              <div className="mb-5 flex items-center justify-between">
                <p className="text-[13.5px] font-medium text-foreground">Weekly progress</p>
                <p className="text-[12px] text-muted-foreground tabular-nums">{weekStats.days}/7 active days</p>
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
                <Link to="/raman/planner" className={`text-sm font-medium text-foreground/80 hover:text-foreground inline-flex items-center gap-1 rounded-md px-1 py-0.5 ${FOCUS_RING}`}>
                  Open planner <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              }
            />
            <div className="mt-6 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              <PlannerCard title="Today"     subtitle={last ? `Finish ${last.label}` : "Plan a session"} icon={Calendar}     accent="text-primary" />
              <PlannerCard title="Tomorrow"  subtitle="Practice quiz · 20 min"                            icon={Target}       accent="text-sky-600" />
              <PlannerCard title="Revision"  subtitle={weakTopics[0]?.label ?? "Weak topics await"}      icon={Sparkles}     accent="text-rose-600" />
              <PlannerCard title="Deadlines" subtitle="No deadlines this week"                            icon={ClipboardList} accent="text-amber-700" />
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
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-muted-foreground/80">{eyebrow}</p>
        <h2 className="mt-1.5 text-[20px] sm:text-[22px] font-semibold -tracking-[0.015em] text-foreground">{title}</h2>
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
    <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/80 px-3 py-1.5 backdrop-blur-sm">
      <Icon className={`size-3.5 ${tint}`} strokeWidth={2} aria-hidden />
      <span className="text-[11.5px] text-muted-foreground">{label}</span>
      <span className="text-[12.5px] font-semibold text-foreground tabular-nums">{value}</span>
    </div>
  );
}

function ProgressRing({ pct }: { pct: number }) {
  const size = 40;
  const stroke = 3.5;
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
        className="fill-none stroke-foreground transition-[stroke-dashoffset] duration-700 ease-out"
        strokeDasharray={c}
        strokeDashoffset={c - (c * clamped) / 100}
      />
      <text
        x="50%"
        y="50%"
        dominantBaseline="central"
        textAnchor="middle"
        transform={`rotate(90 ${size / 2} ${size / 2})`}
        className="fill-foreground text-[9.5px] font-semibold tabular-nums"
      >
        {clamped}%
      </text>
    </svg>
  );
}

function RecCard({
  accent,
  icon: Icon,
  title,
  body,
  to,
  cta,
}: {
  accent: string;
  icon: LucideIcon;
  title: string;
  body: string;
  to: string;
  cta: string;
}) {
  return (
    <Link
      to={to}
      className={`group relative block rounded-2xl border border-border/60 bg-card p-5 transition-all duration-200 hover:border-foreground/15 hover:shadow-[0_1px_0_rgba(0,0,0,0.02),0_8px_24px_-16px_rgba(0,0,0,0.18)] ${FOCUS_RING}`}
    >
      <div className={`grid size-9 place-items-center rounded-xl ${accent}`}>
        <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
      </div>
      <p className="mt-4 text-[14.5px] font-semibold text-foreground -tracking-[0.005em]">{title}</p>
      <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground line-clamp-2">{body}</p>
      <span className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-foreground/80 group-hover:text-foreground">
        {cta} <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
      </span>
    </Link>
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
    <div className="rounded-2xl border border-border/60 bg-card p-4 transition-colors hover:border-foreground/15">
      <div className="flex items-center justify-between">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/80">{label}</p>
        <Icon className={`size-4 ${tint}`} strokeWidth={2} aria-hidden />
      </div>
      <p className="mt-3 text-[24px] font-semibold -tracking-[0.02em] text-foreground tabular-nums">{value}</p>
      <p className="mt-1 text-[12px] text-muted-foreground">{caption}</p>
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
    <div className="flex items-end justify-between gap-2 h-28">
      {days.map((d, i) => {
        const h = Math.max(4, (counts[i] / max) * 100);
        const isToday = d.toDateString() === now.toDateString();
        return (
          <div key={i} className="flex flex-1 flex-col items-center gap-2">
            <div className="flex w-full flex-1 items-end">
              <div
                className={[
                  "w-full rounded-md transition-[height] duration-500 ease-out",
                  isToday ? "bg-foreground" : "bg-muted",
                ].join(" ")}
                style={{ height: `${h}%` }}
                title={`${counts[i]} session${counts[i] === 1 ? "" : "s"}`}
              />
            </div>
            <span className={`text-[10px] font-medium tabular-nums ${isToday ? "text-foreground" : "text-muted-foreground"}`}>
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
  accent,
}: {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  accent: string;
}) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-5 transition-colors hover:border-foreground/15">
      <div className="grid size-9 place-items-center rounded-xl bg-muted">
        <Icon className={`size-[18px] ${accent}`} strokeWidth={1.75} aria-hidden />
      </div>
      <p className="mt-4 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/80">{title}</p>
      <p className="mt-1 text-[14px] font-medium text-foreground line-clamp-2">{subtitle}</p>
    </div>
  );
}

function EmptyRow({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <div className="mt-6 flex items-center gap-4 rounded-2xl border border-dashed border-border/70 bg-card/40 p-6 text-[13.5px] text-muted-foreground">
      <span className="grid size-10 place-items-center rounded-xl bg-muted text-foreground/70">
        <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
      </span>
      <p>{label}</p>
    </div>
  );
}
