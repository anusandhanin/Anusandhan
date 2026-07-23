// Classroom Dashboard — Learning Command Center.
// Transformed from a widget collection into an intelligent, question-answering
// operating system: Today's Focus (with "why"), Learning Journey, Learning
// Timeline, proactive Raman strip, visible study workflow, ambient motion.
// Backend logic / routes / APIs untouched — experience layer only.

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Brain,
  Calendar,
  CalendarClock,
  Camera,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Compass,
  Flame,
  GraduationCap,
  Layers,
  Lightbulb,
  MessageCircleQuestion,
  Network,
  NotebookPen,
  Play,
  Route as RouteIcon,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Wand2,
  X,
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
      { name: "description", content: "Your Learning Command Center — Today's Focus, Learning Journey, Timeline, and proactive guidance from Raman." },
      { property: "og:title", content: "Classroom — Anusandhan" },
      { property: "og:description", content: "A premium operating system for learning." },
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

function readExamDate(): Date | null {
  if (typeof window === "undefined") return null;
  try {
    const v = window.localStorage.getItem("anusandhan:exam-date");
    if (!v) return null;
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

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

  const examDate = useMemo(() => readExamDate(), []);
  const daysToExam = examDate
    ? Math.max(0, Math.ceil((examDate.getTime() - Date.now()) / 86_400_000))
    : null;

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
      else if (i === 0) continue;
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

  // ── Today's Focus: computes the highest-signal next action + WHY ──
  const focus = useMemo(() => {
    if (weakTopics[0]) {
      const t = weakTopics[0];
      const mastery = Math.round((t.mastery ?? t.avgAccuracy ?? 0) * 100);
      return {
        eyebrow: "Today's Focus",
        title: `Revise ${t.label}`,
        why: `Your mastery is ${mastery}%. Revising now — before it slips further — protects two weeks of prior effort and lifts overall accuracy fastest.`,
        cta: "Revise this topic",
        to: `/classroom/${encodeURIComponent(t.key)}`,
        badge: `${mastery}% mastery`,
        badgeTone: "amber" as const,
        estMin: 15,
      };
    }
    if (last?.slug) {
      return {
        eyebrow: "Today's Focus",
        title: `Continue ${last.label}`,
        why: `You're mid-way through this chapter. Finishing the next section keeps momentum — spaced short sessions beat long re-starts.`,
        cta: "Resume chapter",
        to: `/classroom/${last.slug}`,
        badge: "In progress",
        badgeTone: "emerald" as const,
        estMin: 20,
      };
    }
    return {
      eyebrow: "Today's Focus",
      title: "Choose your first chapter",
      why: `Anusandhan builds a personalised plan the moment you open a chapter. It only takes 10 minutes to get your first recommendation.`,
      cta: "Browse chapters",
      to: "/exam-hub",
      badge: "New here",
      badgeTone: "sky" as const,
      estMin: 10,
    };
  }, [weakTopics, last]);

  // ── Proactive Raman suggestion (dismissible per-day) ──
  const [suggestionDismissed, setSuggestionDismissed] = useState(false);
  useEffect(() => {
    try {
      const key = `anusandhan:raman-suggestion-dismissed:${new Date().toDateString()}`;
      if (window.localStorage.getItem(key) === "1") setSuggestionDismissed(true);
    } catch { /* noop */ }
  }, []);
  const dismissSuggestion = () => {
    try {
      const key = `anusandhan:raman-suggestion-dismissed:${new Date().toDateString()}`;
      window.localStorage.setItem(key, "1");
    } catch { /* noop */ }
    setSuggestionDismissed(true);
  };
  const proactive = useMemo(() => {
    if (weekStats.streak >= 3)
      return {
        text: `You're on a ${weekStats.streak}-day streak — a 12-minute session keeps it alive tonight.`,
        cta: "Start a short session",
        to: last?.slug ? `/classroom/${last.slug}` : "/classroom/features/flashcards",
      };
    if (weakTopics[0])
      return {
        text: `I noticed ${weakTopics[0].label} is your weakest topic this week. Want a 10-question recall set?`,
        cta: "Generate quiz",
        to: "/classroom/features/quiz",
      };
    if (!last)
      return {
        text: "Tell me your target exam and I'll build a 4-week plan you can actually follow.",
        cta: "Talk to Raman",
        to: "/ask-raman",
      };
    return {
      text: `Finish ${last.label} today, then I'll queue flashcards from the new sections tomorrow.`,
      cta: "Resume chapter",
      to: `/classroom/${last.slug}`,
    };
  }, [weekStats.streak, weakTopics, last]);

  // ── Learning Workflow chain (Read → Notes → Quiz → Flashcards → Revision → Mock) ──
  const workflow = useMemo(() => {
    const todayKey = new Date().toDateString();
    const usedToday = (s: StudyFeatureSlug) => {
      const ts = activityMap[s]?.lastOpenedAt;
      return ts ? new Date(ts).toDateString() === todayKey : false;
    };
    return [
      { key: "read", label: "Read",       icon: BookOpen,     to: "/classroom/features/pdf",        done: usedToday("pdf") || !!last },
      { key: "notes", label: "Notes",     icon: NotebookPen,  to: "/notes",                          done: usedToday("notes") },
      { key: "quiz",  label: "Quiz",      icon: Target,       to: "/classroom/features/quiz",        done: usedToday("quiz") },
      { key: "cards", label: "Flashcards",icon: Layers,       to: "/classroom/features/flashcards",  done: usedToday("flashcards") },
      { key: "rev",   label: "Revision",  icon: Sparkles,     to: "/classroom/features/mind-maps",   done: usedToday("mind-maps") },
      { key: "mock",  label: "Mock",      icon: Trophy,       to: "/exam-hub",                       done: false },
    ];
  }, [activityMap, last]);
  const workflowIndex = Math.max(0, workflow.findIndex((s) => !s.done));

  // ── Learning Journey milestones (beginner → exam-ready) ──
  const journeyProgress = Math.min(1, (weekStats.streak * 6 + missionPct + (subjects?.length ?? 0) * 5) / 100);
  const journeyStages: Array<{ label: string; caption: string }> = [
    { label: "Beginner",   caption: "Orient" },
    { label: "Foundation", caption: "Concepts" },
    { label: "Practice",   caption: "Recall" },
    { label: "Sharpening", caption: "Weak spots" },
    { label: "Exam-ready", caption: "Full mocks" },
  ];

  const quickActions: Array<{ label: string; to: string; icon: LucideIcon; accent: string }> = [
    { label: "Open Reader",         to: "/classroom/features/pdf",        icon: BookOpen,               accent: "text-amber-700 bg-amber-100/70" },
    { label: "Take Notes",          to: "/notes",                          icon: NotebookPen,            accent: "text-emerald-700 bg-emerald-100/70" },
    { label: "Generate Flashcards", to: "/classroom/features/flashcards",  icon: Layers,                 accent: "text-sky-700 bg-sky-100/70" },
    { label: "Practice Quiz",       to: "/classroom/features/quiz",        icon: Target,                 accent: "text-rose-700 bg-rose-100/70" },
    { label: "Mind Map",            to: "/classroom/features/mind-maps",   icon: Network,                accent: "text-violet-700 bg-violet-100/70" },
    { label: "Ask Raman",           to: "/ask-raman",                      icon: MessageCircleQuestion,  accent: "text-indigo-700 bg-indigo-100/70" },
    { label: "Study Planner",       to: "/raman/planner",                  icon: Calendar,               accent: "text-lime-800 bg-lime-100/70" },
    { label: "Scan Question",       to: "/ask-raman",                      icon: Camera,                 accent: "text-fuchsia-700 bg-fuchsia-100/70" },
  ];

  const remainingMinutes = focus.estMin;

  return (
    <AppShell>
      <div className="relative -mx-4 sm:-mx-6 lg:-mx-8 -my-4 sm:-my-6 min-h-[calc(100dvh-4rem)] overflow-hidden bg-[hsl(38_40%_98.5%)]">
        {/* Ambient motion — soft, slow, non-distracting */}
        <AmbientBackdrop />

        <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 pb-20 space-y-14 sm:space-y-16 [font-feature-settings:'ss01','cv11']">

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
                <StatChip icon={Flame}  label="Streak"       value={`${weekStats.streak} day${weekStats.streak === 1 ? "" : "s"}`} tint="text-orange-600" />
                <StatChip icon={Target} label="Today's goal" value={`${completed}/${mission.length}`} tint="text-emerald-600" />
                <StatChip icon={Clock}  label="Studied"      value={`${weekStats.studyMinutes}m`} tint="text-sky-600" />
                {daysToExam !== null && (
                  <StatChip icon={CalendarClock} label="To exam" value={`${daysToExam}d`} tint="text-fuchsia-700" />
                )}
              </div>
            </div>
          </section>

          {/* ── 1a. Proactive Raman strip ───────────────────────── */}
          {!suggestionDismissed && (
            <section aria-label="Raman suggests">
              <div className="group relative overflow-hidden rounded-2xl border border-border/60 bg-card/80 backdrop-blur-sm px-5 py-4 sm:px-6 shadow-[0_1px_0_rgba(0,0,0,0.02)]">
                <div className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-indigo-400/60 via-violet-400/50 to-fuchsia-400/60" />
                <div className="flex flex-wrap items-center gap-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-100/70 text-indigo-700">
                    <Sparkles className="size-[18px]" strokeWidth={1.75} aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/80">
                      Raman noticed
                    </p>
                    <p className="mt-0.5 text-[14px] leading-relaxed text-foreground">
                      {proactive.text}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Link
                      to={proactive.to}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-full bg-foreground px-4 text-[13px] font-medium text-background transition-colors hover:bg-foreground/90 ${FOCUS_RING}`}
                    >
                      {proactive.cta}
                      <ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                    <button
                      type="button"
                      onClick={dismissSuggestion}
                      aria-label="Dismiss suggestion"
                      className={`grid size-9 place-items-center rounded-full text-muted-foreground/70 hover:text-foreground hover:bg-muted/70 transition-colors ${FOCUS_RING}`}
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ── 2. Today's Focus (with WHY) ─────────────────────── */}
          <section aria-label="Today's focus">
            <SectionHeader eyebrow={focus.eyebrow} title="What matters most right now" />
            <div className="mt-6 relative overflow-hidden rounded-2xl border border-border/60 bg-card shadow-[0_1px_0_rgba(0,0,0,0.02),0_12px_36px_-24px_rgba(0,0,0,0.18)]">
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/[0.05] via-transparent to-transparent" />
              <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl motion-safe:animate-[pulse_6s_ease-in-out_infinite]" />
              <div className="relative grid gap-8 p-6 sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary">
                      <Compass className="size-3" aria-hidden />
                      Today's Focus
                    </span>
                    <FocusBadge tone={focus.badgeTone}>{focus.badge}</FocusBadge>
                  </div>
                  <h3 className="mt-4 text-[26px] sm:text-[30px] leading-tight font-semibold -tracking-[0.015em] text-foreground">
                    {focus.title}
                  </h3>

                  {/* WHY — the distinguishing element */}
                  <div className="mt-4 rounded-xl border border-border/50 bg-muted/40 px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/80">
                      Why this, why now
                    </p>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-foreground/85">
                      {focus.why}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-5 text-sm text-muted-foreground tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <TrendingUp className="size-4 text-emerald-600" aria-hidden />
                      {last ? "58% chapter progress" : "Fresh start"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="size-4" aria-hidden />
                      ~{remainingMinutes} min
                    </span>
                  </div>

                  <div className="mt-4 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-foreground/85 transition-[width] duration-700 ease-out"
                      style={{ width: last ? "58%" : "6%" }}
                    />
                  </div>

                  <div className="mt-7 flex flex-wrap items-center gap-2">
                    <Link
                      to={focus.to}
                      className={`inline-flex h-11 items-center gap-2 rounded-full bg-foreground px-6 text-[14px] font-medium text-background transition-colors hover:bg-foreground/90 ${FOCUS_RING}`}
                    >
                      {focus.cta}
                      <ArrowRight className="size-4" aria-hidden />
                    </Link>
                    <Link
                      to="/ask-raman"
                      className={`inline-flex h-11 items-center gap-2 rounded-full border border-border/70 bg-card px-5 text-[13.5px] font-medium text-foreground/85 hover:bg-muted/60 transition-colors ${FOCUS_RING}`}
                    >
                      Ask why
                    </Link>
                  </div>
                </div>

                <div className="hidden lg:flex h-36 w-36 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 to-primary/[0.02] ring-1 ring-primary/10">
                  <GraduationCap className="size-16 text-primary/70" strokeWidth={1.5} aria-hidden />
                </div>
              </div>
            </div>
          </section>

          {/* ── 2b. Learning Workflow chain ────────────────────── */}
          <section aria-label="Learning workflow">
            <SectionHeader
              eyebrow="Your workflow"
              title="How one topic becomes mastery"
              trailing={
                <span className="text-[12px] text-muted-foreground tabular-nums">
                  Next step: <span className="font-medium text-foreground">{workflow[workflowIndex]?.label ?? "Mock"}</span>
                </span>
              }
            />
            <WorkflowChain steps={workflow} activeIndex={workflowIndex} />
          </section>

          {/* ── 3. Classroom Showcase ─────────────────────────── */}
          <ClassroomShowcase />

          {/* ── 4. Today's Mission ────────────────────────────── */}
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

          {/* ── 5. Learning Journey ───────────────────────────── */}
          <section aria-label="Learning journey">
            <SectionHeader
              eyebrow="Your journey"
              title="From beginner to exam-ready"
              trailing={
                <span className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground">
                  <RouteIcon className="size-3.5" aria-hidden />
                  {Math.round(journeyProgress * 100)}% along
                </span>
              }
            />
            <div className="mt-6 rounded-2xl border border-border/60 bg-card p-6 sm:p-8">
              <LearningJourney stages={journeyStages} progress={journeyProgress} />
              <p className="mt-6 text-[13px] text-muted-foreground max-w-2xl">
                {journeyProgress < 0.2
                  ? "You're just orienting yourself. Read one chapter today to unlock your foundation stage."
                  : journeyProgress < 0.5
                  ? "Foundation is forming. Alternate reading with recall practice to move into sharpening."
                  : journeyProgress < 0.8
                  ? "You're sharpening. Focus on weak topics and start timed sections."
                  : "Exam-ready territory. Full mocks and cold-recall are what move the needle now."}
              </p>
            </div>
          </section>

          {/* ── 6. Quick Actions ──────────────────────────────── */}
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

          {/* ── 7. AI Recommendations ─────────────────────────── */}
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

          {/* ── 8. Learning Timeline ──────────────────────────── */}
          <section aria-label="Learning timeline">
            <SectionHeader
              eyebrow="Timeline"
              title="Your recent learning, in order"
              trailing={
                timeline.length > 0 ? (
                  <span className="text-[12px] text-muted-foreground tabular-nums">
                    {timeline.length} recent event{timeline.length === 1 ? "" : "s"}
                  </span>
                ) : undefined
              }
            />
            {timeline.length > 0 ? (
              <LearningTimeline entries={timeline.slice(0, 10)} />
            ) : subjectsLoading ? (
              <div className="mt-6 space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-4 rounded-2xl border border-border/60 bg-card p-4">
                    <div className="size-10 rounded-xl bg-muted animate-pulse" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-1/3 rounded bg-muted animate-pulse" />
                      <div className="h-2.5 w-1/5 rounded bg-muted animate-pulse" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={ClipboardList}
                title="Your timeline is a blank page"
                body="Every chapter you open, quiz you finish, and flashcard you review will appear here — with a clear next step."
                ctaLabel={last ? "Resume last chapter" : "Open a chapter"}
                ctaTo={last?.slug ? `/classroom/${last.slug}` : "/exam-hub"}
              />
            )}
          </section>

          {/* ── 9. Statistics ─────────────────────────────────── */}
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

          {/* ── 10. Upcoming Study Planner ────────────────────── */}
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
              <PlannerCard title="Today"     subtitle={last ? `Finish ${last.label}` : "Plan a session"} icon={Calendar}      accent="text-primary" />
              <PlannerCard title="Tomorrow"  subtitle="Practice quiz · 20 min"                            icon={Target}        accent="text-sky-600" />
              <PlannerCard title="Revision"  subtitle={weakTopics[0]?.label ?? "Weak topics await"}       icon={Sparkles}      accent="text-rose-600" />
              <PlannerCard title="Deadlines" subtitle={daysToExam !== null ? `Exam in ${daysToExam} days` : "No deadlines this week"} icon={ClipboardList} accent="text-amber-700" />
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

function FocusBadge({ tone, children }: { tone: "amber" | "emerald" | "sky"; children: React.ReactNode }) {
  const tones: Record<string, string> = {
    amber:   "bg-amber-100/80 text-amber-800",
    emerald: "bg-emerald-100/80 text-emerald-800",
    sky:     "bg-sky-100/80 text-sky-800",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium ${tones[tone]}`}>
      {children}
    </span>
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

function EmptyState({
  icon: Icon,
  title,
  body,
  ctaLabel,
  ctaTo,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  ctaLabel: string;
  ctaTo: string;
}) {
  return (
    <div className="mt-6 rounded-2xl border border-dashed border-border/70 bg-card/40 p-8 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-muted text-foreground/70">
        <Icon className="size-5" strokeWidth={1.75} aria-hidden />
      </span>
      <p className="mt-4 text-[15px] font-semibold text-foreground">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-muted-foreground">{body}</p>
      <Link
        to={ctaTo}
        className={`mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-5 text-[13px] font-medium text-background hover:bg-foreground/90 transition-colors ${FOCUS_RING}`}
      >
        {ctaLabel}
        <ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </div>
  );
}

// ─── new intelligent surfaces ─────────────────────────────────────────

function AmbientBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -top-32 -left-24 h-[420px] w-[420px] rounded-full bg-primary/[0.06] blur-3xl motion-safe:animate-[pulse_10s_ease-in-out_infinite]" />
      <div className="absolute top-1/3 -right-32 h-[380px] w-[380px] rounded-full bg-fuchsia-300/[0.08] blur-3xl motion-safe:animate-[pulse_14s_ease-in-out_infinite]" />
      <div className="absolute bottom-0 left-1/3 h-[360px] w-[360px] rounded-full bg-sky-300/[0.07] blur-3xl motion-safe:animate-[pulse_12s_ease-in-out_infinite]" />
    </div>
  );
}

function WorkflowChain({
  steps,
  activeIndex,
}: {
  steps: Array<{ key: string; label: string; icon: LucideIcon; to: string; done: boolean }>;
  activeIndex: number;
}) {
  return (
    <div className="mt-6 rounded-2xl border border-border/60 bg-card p-4 sm:p-5">
      <div className="flex items-stretch gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {steps.map((s, i) => {
          const isActive = i === activeIndex;
          const state: "done" | "active" | "todo" = s.done ? "done" : isActive ? "active" : "todo";
          const dot =
            state === "done"
              ? "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200"
              : state === "active"
              ? "bg-foreground text-background ring-1 ring-foreground"
              : "bg-muted text-foreground/70 ring-1 ring-border/60";
          return (
            <div key={s.key} className="flex items-center gap-1">
              <Link
                to={s.to}
                className={`group flex min-w-[92px] flex-col items-center gap-2 rounded-xl px-3 py-3 transition-colors hover:bg-muted/60 ${FOCUS_RING}`}
              >
                <span className={`grid size-10 place-items-center rounded-xl transition-transform group-hover:scale-[1.04] ${dot}`}>
                  <s.icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
                </span>
                <span className={`text-[12px] font-medium ${state === "todo" ? "text-muted-foreground" : "text-foreground"}`}>
                  {s.label}
                </span>
                <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground/70">
                  {state === "done" ? "Done" : state === "active" ? "Next" : "Later"}
                </span>
              </Link>
              {i < steps.length - 1 && (
                <ChevronRight className="size-4 shrink-0 text-muted-foreground/50" aria-hidden />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LearningJourney({
  stages,
  progress,
}: {
  stages: Array<{ label: string; caption: string }>;
  progress: number; // 0..1
}) {
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  const currentIdx = Math.min(stages.length - 1, Math.floor(progress * stages.length));
  return (
    <div>
      <div className="relative">
        <div className="absolute left-0 right-0 top-3 h-[3px] rounded-full bg-muted" />
        <div
          className="absolute left-0 top-3 h-[3px] rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 to-fuchsia-400 transition-[width] duration-700 ease-out"
          style={{ width: `${pct}%` }}
        />
        <div className="relative grid" style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` }}>
          {stages.map((s, i) => {
            const reached = i <= currentIdx;
            return (
              <div key={s.label} className="flex flex-col items-center gap-2">
                <span
                  className={[
                    "grid size-7 place-items-center rounded-full ring-2 ring-background transition-colors",
                    reached ? "bg-foreground text-background" : "bg-muted text-foreground/50",
                  ].join(" ")}
                >
                  <span className="text-[10px] font-semibold tabular-nums">{i + 1}</span>
                </span>
                <span className={`text-[12px] font-medium ${reached ? "text-foreground" : "text-muted-foreground"}`}>
                  {s.label}
                </span>
                <span className="text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground/70">
                  {s.caption}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function LearningTimeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="mt-6 relative space-y-3 before:absolute before:left-[19px] before:top-2 before:bottom-2 before:w-px before:bg-border/60">
      {entries.map((t) => {
        const f = getStudyFeature(t.slug);
        const Icon = f?.icon ?? BookOpen;
        const label = f?.label ?? t.slug;
        const to = f ? `/classroom/features/${f.slug}` : "/classroom";
        const kindLabel =
          t.kind === "complete" ? "Completed"
          : t.kind === "session-start" ? "Started session"
          : t.kind === "session-end" ? "Ended session"
          : "Opened";
        return (
          <li key={`${t.slug}-${t.ts}`} className="relative pl-12">
            <span className="absolute left-2 top-3 grid size-8 place-items-center rounded-full bg-card ring-1 ring-border/60 text-foreground/80">
              <Icon className="size-[15px]" strokeWidth={1.75} aria-hidden />
            </span>
            <Link
              to={to}
              className={`flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card px-4 py-3 transition-colors hover:border-foreground/15 hover:bg-muted/30 ${FOCUS_RING}`}
            >
              <div className="min-w-0">
                <p className="text-[13.5px] font-medium text-foreground truncate">{label}</p>
                <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                  <span className="uppercase tracking-[0.14em]">{kindLabel}</span>
                  <span className="mx-1.5">·</span>
                  <span className="tabular-nums">{relativeTime(t.ts)}</span>
                </p>
              </div>
              <ArrowRight className="size-4 text-foreground/30" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
