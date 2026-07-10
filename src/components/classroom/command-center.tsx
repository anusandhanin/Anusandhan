import { memo, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  Sparkles, PlayCircle, Flame, Timer, TrendingUp, ArrowRight, Rocket,
  NotebookPen, Target, Layers, ScrollText, Check, Compass, RefreshCw,
  Wand2, BookOpen, MessageCircle, ChevronRight, CalendarDays, Plus,
} from "lucide-react";
import { Reveal } from "@/lib/motion";
import type { SubjectGroup, TopicSummary } from "@/lib/study-hub";
import type { StudyHub } from "@/lib/study-hubs";
import type { LastChapter } from "@/lib/classroom-context";

/* ────────── Helpers ────────── */

function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5) return "Still up";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 21) return "Good evening";
  return "Winding down";
}

function firstName(nameOrEmail: string | null | undefined) {
  if (!nameOrEmail) return "learner";
  const raw = nameOrEmail.includes("@") ? nameOrEmail.split("@")[0] : nameOrEmail;
  const first = raw.split(/[\s._-]+/)[0] ?? raw;
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}

function computeStreak(hubs: StudyHub[]): number {
  if (!hubs.length) return 0;
  const days = new Set(
    hubs.map((h) => new Date(h.lastOpenedAt).toISOString().slice(0, 10)),
  );
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 60; i++) {
    const key = cursor.toISOString().slice(0, 10);
    if (days.has(key)) streak++;
    else if (i > 0) break;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function slugFrom(label: string) {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/* ────────── Root ────────── */

export function ClassroomCommandCenter({
  name, email, hubs, subjects, weakTopics, last,
}: {
  name: string | null;
  email: string | null;
  hubs: StudyHub[];
  subjects: SubjectGroup[] | undefined;
  weakTopics: TopicSummary[];
  last: LastChapter | null;
}) {
  const recentHubs = useMemo(
    () => [...hubs].sort((a, b) => b.lastOpenedAt - a.lastOpenedAt),
    [hubs],
  );
  const heroHub = recentHubs[0];
  const streak = useMemo(() => computeStreak(hubs), [hubs]);
  const avgMastery = useMemo(() => {
    const arr = (subjects ?? []).map((g) => g.mastery).filter((v): v is number => v != null);
    return arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 100) : 0;
  }, [subjects]);
  const studyMinutes = useMemo(() => {
    // Sum estimated time for hubs opened today
    const today = new Date().toISOString().slice(0, 10);
    return hubs
      .filter((h) => new Date(h.lastOpenedAt).toISOString().slice(0, 10) === today)
      .reduce((s, h) => s + (h.estimatedStudyTime ?? 20), 0);
  }, [hubs]);
  const displayName = firstName(name || email);

  return (
    <div className="min-h-dvh" style={{ background: "var(--warm-bg)", color: "var(--warm-ink)" }}>
      <div className="mk-container py-8 sm:py-10 space-y-10 sm:space-y-14">
        <WelcomeHero
          name={displayName}
          hub={heroHub ?? null}
          last={last}
          streak={streak}
          studyMinutes={studyMinutes}
          avgMastery={avgMastery}
        />

        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <DailyMission hub={heroHub ?? null} />
          <ContinueLearning hubs={recentHubs.slice(0, 4)} />
        </div>

        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <StreakCard streak={streak} hubs={hubs} />
          <RecommendationsCard weakTopics={weakTopics} last={last} streak={streak} />
        </div>

        <SubjectDashboard subjects={subjects} />
      </div>
    </div>
  );
}

/* ────────── Welcome Hero ────────── */

const WelcomeHero = memo(function WelcomeHero({
  name, hub, last, streak, studyMinutes, avgMastery,
}: {
  name: string;
  hub: StudyHub | null;
  last: LastChapter | null;
  streak: number;
  studyMinutes: number;
  avgMastery: number;
}) {
  const chapterLabel = hub?.title ?? last?.label ?? null;
  const resumeSlug = hub?.id ?? last?.slug;
  const resumeStage = (hub?.currentStage ?? last?.stage ?? "learn") as string;

  return (
    <Reveal>
      <section
        className="relative overflow-hidden rounded-[36px] px-6 sm:px-10 py-10 sm:py-14 border border-black/5"
        style={{
          background:
            "linear-gradient(135deg, color-mix(in oklab, var(--a-cyan) 22%, white) 0%, color-mix(in oklab, var(--a-lavender) 22%, white) 55%, color-mix(in oklab, var(--a-yellow) 22%, white) 100%)",
          boxShadow: "var(--mk-shadow-2)",
        }}
      >
        <div
          className="pointer-events-none absolute -top-24 -right-16 size-72 mk-blob opacity-40"
          style={{ background: "var(--a-coral)" }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-32 -left-10 size-80 mk-blob opacity-30"
          style={{ background: "var(--a-lime)" }}
          aria-hidden="true"
        />

        <div className="relative grid gap-8 lg:grid-cols-[1.4fr_0.9fr] items-end">
          <div className="min-w-0">
            <span className="mk-eyebrow">
              <span className="size-2 rounded-full" style={{ background: "var(--a-indigo)" }} />
              Classroom · Today
            </span>
            <h1 className="mt-4 font-heading font-extrabold tracking-[-0.03em] leading-[0.98] text-[color:var(--warm-ink)] text-[clamp(2.2rem,5.5vw,4rem)]">
              {greeting()}, <span className="italic text-[color:var(--a-indigo)]">{name}</span>.
            </h1>
            <p className="mt-4 text-[17px] sm:text-[19px] text-[color:var(--warm-ink)]/75 max-w-2xl">
              {chapterLabel
                ? <>Ready to continue <span className="font-semibold text-[color:var(--warm-ink)]">{chapterLabel}</span>? A calm 25-minute session today keeps momentum.</>
                : <>Let's start your first chapter. Anusandhan builds notes, quizzes, flashcards and revision around it — automatically.</>}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {resumeSlug ? (
                <Link
                  to="/classroom/$chapter"
                  params={{ chapter: resumeSlug }}
                  search={{ stage: resumeStage as any }}
                  className="mk-press inline-flex items-center gap-2 h-13 px-6 rounded-full bg-[color:var(--warm-ink)] text-white font-semibold text-[15px]"
                  style={{ height: 52, boxShadow: "var(--mk-shadow-3)" }}
                >
                  <PlayCircle className="size-4" /> Continue learning
                </Link>
              ) : (
                <Link
                  to="/study-hub/new"
                  className="mk-press inline-flex items-center gap-2 h-13 px-6 rounded-full bg-[color:var(--warm-ink)] text-white font-semibold text-[15px]"
                  style={{ height: 52, boxShadow: "var(--mk-shadow-3)" }}
                >
                  <Rocket className="size-4" /> Start a chapter
                </Link>
              )}
              <a
                href="#today-mission"
                className="mk-press inline-flex items-center gap-2 rounded-full bg-white/70 backdrop-blur border border-black/5 px-5 font-semibold text-[14px] text-[color:var(--warm-ink)]"
                style={{ height: 52 }}
              >
                <Sparkles className="size-4" /> Today's mission
              </a>
            </div>
          </div>

          <ul className="grid grid-cols-3 gap-3 sm:gap-4">
            <HeroStat icon={Timer} label="Today" value={studyMinutes > 0 ? `${studyMinutes}m` : "—"} tint="var(--a-cyan)" />
            <HeroStat icon={Flame} label="Streak" value={`${streak}d`} tint="var(--a-coral)" />
            <HeroStat icon={TrendingUp} label="Mastery" value={`${avgMastery}%`} tint="var(--a-lime)" />
          </ul>
        </div>
      </section>
    </Reveal>
  );
});

const HeroStat = memo(function HeroStat({
  icon: Icon, label, value, tint,
}: { icon: LucideIcon; label: string; value: string; tint: string }) {
  return (
    <li
      className="rounded-3xl bg-white/85 backdrop-blur border border-black/5 p-4 sm:p-5"
      style={{ boxShadow: "var(--mk-shadow-1)" }}
    >
      <span
        className="size-10 rounded-2xl grid place-items-center"
        style={{ background: `color-mix(in oklab, ${tint} 55%, white)` }}
        aria-hidden="true"
      >
        <Icon className="size-5 text-[color:var(--warm-ink)]" strokeWidth={2.2} />
      </span>
      <div className="mt-3 text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/55">
        {label}
      </div>
      <div className="mt-0.5 font-heading text-2xl font-extrabold tabular-nums text-[color:var(--warm-ink)]">
        {value}
      </div>
    </li>
  );
});

/* ────────── Daily Mission ────────── */

const MISSION_ITEMS: { key: string; label: string; icon: LucideIcon; minutes: number; done: boolean; to: string }[] = [
  { key: "notes",     label: "Read today's notes",     icon: NotebookPen, minutes: 20, done: true,  to: "/notes" },
  { key: "quiz",      label: "Practice a quick quiz",  icon: Target,      minutes: 15, done: true,  to: "/quizzes" },
  { key: "flash",     label: "Flip due flashcards",    icon: Layers,      minutes: 25, done: false, to: "/flashcards" },
  { key: "pyq",       label: "Solve 5 PYQs",           icon: ScrollText,  minutes: 45, done: false, to: "/exam-hub" },
];

const DailyMission = memo(function DailyMission({ hub }: { hub: StudyHub | null }) {
  const total = MISSION_ITEMS.reduce((s, i) => s + i.minutes, 0);
  const done = MISSION_ITEMS.filter((i) => i.done);
  const pct = Math.round((done.length / MISSION_ITEMS.length) * 100);
  const remaining = MISSION_ITEMS.filter((i) => !i.done).reduce((s, i) => s + i.minutes, 0);
  const hoursMins = `${Math.floor(total / 60)}h ${total % 60}m`;

  return (
    <Reveal delay={80}>
      <section
        id="today-mission"
        className="relative rounded-[32px] bg-white border border-black/5 p-6 sm:p-8"
        style={{ boxShadow: "var(--mk-shadow-2)" }}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <span className="mk-eyebrow">
              <span className="size-2 rounded-full" style={{ background: "var(--a-coral)" }} />
              Today's mission
            </span>
            <h2 className="mt-3 font-heading text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[color:var(--warm-ink)]">
              {hub?.subject ? `Push ${hub.subject} forward.` : "Four small wins today."}
            </h2>
            <p className="mt-2 text-sm text-[color:var(--warm-ink)]/65">
              Est. <span className="font-semibold text-[color:var(--warm-ink)]">{hoursMins}</span> · {remaining}m left
            </p>
          </div>
          <MissionRing pct={pct} />
        </div>

        <ul className="mt-6 grid gap-2 sm:gap-3">
          {MISSION_ITEMS.map((item) => (
            <li key={item.key}>
              <Link
                to={item.to}
                className="group flex items-center gap-3 rounded-2xl border border-black/5 bg-[color:var(--warm-bg)]/60 hover:bg-white hover:border-black/10 transition p-3 sm:p-4"
              >
                <span
                  className="shrink-0 size-9 rounded-xl grid place-items-center"
                  style={{ background: item.done ? "var(--a-lime)" : "color-mix(in oklab, var(--a-indigo) 15%, white)" }}
                  aria-hidden="true"
                >
                  {item.done
                    ? <Check className="size-4 text-[color:var(--warm-ink)]" strokeWidth={3} />
                    : <item.icon className="size-4 text-[color:var(--warm-ink)]" strokeWidth={2.2} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className={`font-semibold text-[15px] ${item.done ? "line-through text-[color:var(--warm-ink)]/45" : "text-[color:var(--warm-ink)]"}`}>
                    {item.label}
                  </div>
                  <div className="text-[12px] text-[color:var(--warm-ink)]/55">{item.minutes} min</div>
                </div>
                <ArrowRight className="size-4 text-[color:var(--warm-ink)]/40 group-hover:translate-x-0.5 group-hover:text-[color:var(--warm-ink)] transition" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </Reveal>
  );
});

const MissionRing = memo(function MissionRing({ pct }: { pct: number }) {
  const size = 76;
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = c * (pct / 100);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-hidden="true">
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="fill-none stroke-[color:var(--warm-ink)]/10" />
        <circle
          cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke}
          className="fill-none stroke-[color:var(--a-indigo)] transition-[stroke-dashoffset] duration-700"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center font-heading font-extrabold text-[color:var(--warm-ink)]">
        {pct}%
      </div>
    </div>
  );
});

/* ────────── Continue Learning ────────── */

const ContinueLearning = memo(function ContinueLearning({ hubs }: { hubs: StudyHub[] }) {
  return (
    <Reveal delay={140}>
      <section className="relative rounded-[32px] bg-white border border-black/5 p-6 sm:p-8 h-full" style={{ boxShadow: "var(--mk-shadow-2)" }}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <span className="mk-eyebrow">
              <span className="size-2 rounded-full" style={{ background: "var(--a-cyan)" }} />
              Continue learning
            </span>
            <h2 className="mt-3 font-heading text-2xl font-extrabold tracking-[-0.02em] text-[color:var(--warm-ink)]">
              Pick up where you left off.
            </h2>
          </div>
          <Link to="/study-hub" className="hidden sm:inline-flex items-center gap-1 text-[13px] font-semibold text-[color:var(--warm-ink)]/60 hover:text-[color:var(--warm-ink)]">
            All chapters <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {hubs.length === 0 ? (
          <EmptyBlock
            icon={Rocket}
            title="No chapters yet."
            body="Upload a PDF or start from the syllabus — Anusandhan builds your workspace around it."
            ctaTo="/study-hub/new"
            ctaLabel="Start a chapter"
          />
        ) : (
          <ul className="mt-6 grid gap-3">
            {hubs.map((h) => <ContinueRow key={h.id} hub={h} />)}
          </ul>
        )}
      </section>
    </Reveal>
  );
});

const ContinueRow = memo(function ContinueRow({ hub }: { hub: StudyHub }) {
  const pct = Math.round((hub.progress ?? 0) * 100);
  return (
    <li>
      <Link
        to="/classroom/$chapter"
        params={{ chapter: hub.id }}
        search={{ stage: (hub.currentStage ?? "learn") as any }}
        className="group flex items-center gap-4 rounded-2xl border border-black/5 hover:border-black/10 p-3 sm:p-4 mk-lift bg-white"
      >
        <span
          className="shrink-0 size-11 rounded-2xl grid place-items-center"
          style={{ background: "color-mix(in oklab, var(--a-cyan) 40%, white)" }}
          aria-hidden="true"
        >
          <BookOpen className="size-5 text-[color:var(--warm-ink)]" strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/50 truncate">
            {hub.subject ?? "Chapter"}
          </div>
          <div className="font-semibold text-[15px] text-[color:var(--warm-ink)] truncate">{hub.title}</div>
          <div className="mt-2 flex items-center gap-2">
            <div className="h-1.5 flex-1 rounded-full bg-[color:var(--warm-ink)]/8 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "var(--a-indigo)" }} />
            </div>
            <span className="text-[11px] font-semibold tabular-nums text-[color:var(--warm-ink)]/60">{pct}%</span>
          </div>
        </div>
        <ArrowRight className="size-4 text-[color:var(--warm-ink)]/40 group-hover:translate-x-0.5 group-hover:text-[color:var(--warm-ink)] transition" />
      </Link>
    </li>
  );
});

/* ────────── Streak ────────── */

const StreakCard = memo(function StreakCard({ streak, hubs }: { streak: number; hubs: StudyHub[] }) {
  const days = useMemo(() => {
    const set = new Set(hubs.map((h) => new Date(h.lastOpenedAt).toISOString().slice(0, 10)));
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return { key: d.toISOString().slice(0, 10), label: d.toLocaleDateString(undefined, { weekday: "narrow" }), active: set.has(d.toISOString().slice(0, 10)) };
    });
  }, [hubs]);

  const nextMilestone = streak < 3 ? 3 : streak < 7 ? 7 : streak < 14 ? 14 : streak < 30 ? 30 : streak + 10;
  const toGo = Math.max(0, nextMilestone - streak);

  return (
    <Reveal delay={80}>
      <section
        className="relative overflow-hidden rounded-[32px] p-6 sm:p-8 h-full border border-black/5"
        style={{
          background: "linear-gradient(140deg, color-mix(in oklab, var(--a-coral) 22%, white), color-mix(in oklab, var(--a-yellow) 22%, white))",
          boxShadow: "var(--mk-shadow-2)",
        }}
      >
        <span className="mk-eyebrow">
          <span className="size-2 rounded-full" style={{ background: "var(--a-coral)" }} />
          Learning streak
        </span>
        <div className="mt-3 flex items-baseline gap-3">
          <div className="font-heading text-[64px] leading-none font-extrabold tabular-nums text-[color:var(--warm-ink)]">
            {streak}
          </div>
          <div className="font-heading text-xl font-bold text-[color:var(--warm-ink)]/60">
            {streak === 1 ? "day" : "days"}
          </div>
          <Flame className="size-8 text-[color:var(--a-coral)] animate-pulse ml-1" aria-hidden="true" />
        </div>

        <ul className="mt-6 grid grid-cols-7 gap-2" aria-label="Last 7 days">
          {days.map((d) => (
            <li key={d.key} className="text-center">
              <div
                className="mx-auto size-9 rounded-2xl grid place-items-center font-bold text-[12px]"
                style={{
                  background: d.active ? "var(--a-coral)" : "color-mix(in oklab, var(--warm-ink) 6%, white)",
                  color: d.active ? "white" : "color-mix(in oklab, var(--warm-ink) 55%, white)",
                }}
              >
                {d.active ? <Flame className="size-4" /> : "·"}
              </div>
              <div className="mt-1 text-[10px] font-semibold text-[color:var(--warm-ink)]/50">{d.label}</div>
            </li>
          ))}
        </ul>

        <p className="mt-6 text-sm text-[color:var(--warm-ink)]/70">
          {toGo === 0
            ? <>You just hit <span className="font-semibold text-[color:var(--warm-ink)]">{nextMilestone} days</span>. Beautiful.</>
            : <><span className="font-semibold text-[color:var(--warm-ink)]">{toGo} {toGo === 1 ? "day" : "days"}</span> to your next milestone — {nextMilestone} days.</>}
        </p>
      </section>
    </Reveal>
  );
});

/* ────────── AI Recommendations ────────── */

type Rec = { title: string; hint: string; icon: LucideIcon; tint: string; to: string; params?: any; search?: any };

const RecommendationsCard = memo(function RecommendationsCard({
  weakTopics, last, streak,
}: { weakTopics: TopicSummary[]; last: LastChapter | null; streak: number }) {
  const recs: Rec[] = [];

  if (weakTopics[0]) {
    const mastery = Math.round(((weakTopics[0].mastery ?? weakTopics[0].avgAccuracy) ?? 0) * 100);
    recs.push({
      title: `Revise ${weakTopics[0].label}`,
      hint: `Your retention dropped to ${mastery}%. 10 focused minutes will lift it.`,
      icon: RefreshCw, tint: "var(--a-coral)",
      to: "/classroom/$chapter",
      params: { chapter: slugFrom(weakTopics[0].label) },
      search: { stage: "revise" },
    });
  }
  if (last) {
    const days = Math.max(1, Math.floor((Date.now() - last.openedAt) / 86_400_000));
    if (days >= 2) {
      recs.push({
        title: `Review flashcards for ${last.label}`,
        hint: `You haven't opened this chapter for ${days} days. A quick loop restores memory.`,
        icon: Layers, tint: "var(--a-cyan)",
        to: "/flashcards",
      });
    }
  }
  recs.push({
    title: "Complete a Mock Test",
    hint: "Your recent quiz accuracy suggests you're ready for medium difficulty.",
    icon: Target, tint: "var(--a-indigo)",
    to: "/quizzes",
  });
  if (streak >= 3) {
    recs.push({
      title: `${streak}-day streak — keep the momentum`,
      hint: "A calm 15-minute session today protects your streak.",
      icon: Flame, tint: "var(--a-yellow)",
      to: "/classroom",
    });
  } else {
    recs.push({
      title: "Ask Raman what to study next",
      hint: "Your tutor knows your weak topics and today's mission.",
      icon: MessageCircle, tint: "var(--a-lime)",
      to: "/raman",
    });
  }

  return (
    <Reveal delay={140}>
      <section className="relative rounded-[32px] bg-white border border-black/5 p-6 sm:p-8 h-full" style={{ boxShadow: "var(--mk-shadow-2)" }}>
        <div className="flex items-center justify-between">
          <div>
            <span className="mk-eyebrow">
              <span className="size-2 rounded-full" style={{ background: "var(--a-indigo)" }} />
              Raman recommends
            </span>
            <h2 className="mt-3 font-heading text-2xl font-extrabold tracking-[-0.02em] text-[color:var(--warm-ink)]">
              What to do next.
            </h2>
          </div>
          <Wand2 className="size-5 text-[color:var(--warm-ink)]/40" aria-hidden="true" />
        </div>

        <ul className="mt-6 grid gap-3">
          {recs.map((r) => (
            <li key={r.title}>
              <Link
                to={r.to as any}
                params={r.params}
                search={r.search}
                className="group flex items-start gap-4 rounded-2xl border border-black/5 hover:border-black/10 p-4 mk-lift bg-white"
              >
                <span
                  className="shrink-0 size-10 rounded-2xl grid place-items-center"
                  style={{ background: `color-mix(in oklab, ${r.tint} 45%, white)` }}
                  aria-hidden="true"
                >
                  <r.icon className="size-5 text-[color:var(--warm-ink)]" strokeWidth={2.2} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-[15px] text-[color:var(--warm-ink)]">{r.title}</div>
                  <div className="mt-1 text-[13px] text-[color:var(--warm-ink)]/65 leading-relaxed">{r.hint}</div>
                </div>
                <ArrowRight className="size-4 text-[color:var(--warm-ink)]/40 group-hover:translate-x-0.5 group-hover:text-[color:var(--warm-ink)] transition mt-1" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </Reveal>
  );
});

/* ────────── Subject Dashboard ────────── */

const SubjectDashboard = memo(function SubjectDashboard({ subjects }: { subjects: SubjectGroup[] | undefined }) {
  return (
    <Reveal delay={80}>
      <section>
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <span className="mk-eyebrow">
              <span className="size-2 rounded-full" style={{ background: "var(--a-lime)" }} />
              Your subjects
            </span>
            <h2 className="mt-3 font-heading text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[color:var(--warm-ink)]">
              Every subject, one workspace.
            </h2>
          </div>
          <Link to="/study-hub/new" className="mk-press inline-flex items-center gap-2 h-11 px-4 rounded-full bg-white border border-black/5 font-semibold text-[13px] text-[color:var(--warm-ink)]">
            <Plus className="size-4" /> New subject
          </Link>
        </div>

        {!subjects || subjects.length === 0 ? (
          <EmptyBlock
            icon={Compass}
            title="No subjects yet."
            body="Start a chapter — Anusandhan will organize it under the right subject."
            ctaTo="/study-hub/new"
            ctaLabel="Start a chapter"
            className="mt-6"
          />
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {subjects.slice(0, 6).map((g, i) => (
              <SubjectCard key={g.subject} group={g} tint={ACCENT_ROTATION[i % ACCENT_ROTATION.length]} />
            ))}
          </div>
        )}
      </section>
    </Reveal>
  );
});

const ACCENT_ROTATION = ["var(--a-cyan)", "var(--a-coral)", "var(--a-lime)", "var(--a-yellow)", "var(--a-indigo)", "var(--a-lavender)"];

const SubjectCard = memo(function SubjectCard({ group, tint }: { group: SubjectGroup; tint: string }) {
  const mastery = Math.round((group.mastery ?? 0) * 100);
  const weak = group.topics.filter((t) => (t.mastery ?? t.avgAccuracy ?? 1) < 0.6).length;
  const confidence = mastery >= 80 ? "Strong" : mastery >= 55 ? "Steady" : "Building";
  return (
    <article
      className="relative rounded-[28px] bg-white border border-black/5 p-6 mk-lift"
      style={{ boxShadow: "var(--mk-shadow-2)" }}
    >
      <div className="flex items-center gap-3">
        <span
          className="size-11 rounded-2xl grid place-items-center"
          style={{ background: `color-mix(in oklab, ${tint} 45%, white)` }}
          aria-hidden="true"
        >
          <BookOpen className="size-5 text-[color:var(--warm-ink)]" strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-heading font-extrabold text-[color:var(--warm-ink)] truncate">{group.subject}</div>
          <div className="text-[12px] text-[color:var(--warm-ink)]/60">{group.topics.length} chapters</div>
        </div>
        <div className="text-right">
          <div className="font-heading text-2xl font-extrabold tabular-nums text-[color:var(--warm-ink)]">{mastery}%</div>
          <div className="text-[10px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/50">{confidence}</div>
        </div>
      </div>

      <div className="mt-4 h-2 rounded-full bg-[color:var(--warm-ink)]/8 overflow-hidden">
        <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${mastery}%`, background: tint }} />
      </div>

      <div className="mt-4 flex items-center gap-3 text-[12px] text-[color:var(--warm-ink)]/65">
        <span className="inline-flex items-center gap-1"><CalendarDays className="size-3.5" />Recent</span>
        <span className="inline-flex items-center gap-1"><RefreshCw className="size-3.5" />{weak} to revise</span>
      </div>

      <ul className="mt-4 space-y-1">
        {group.topics.slice(0, 3).map((t) => (
          <li key={t.key}>
            <Link
              to="/classroom/$chapter"
              params={{ chapter: slugFrom(t.label) }}
              search={{ stage: "learn" }}
              className="flex items-center justify-between rounded-xl px-3 py-2 text-[13px] text-[color:var(--warm-ink)]/80 hover:bg-[color:var(--warm-bg)] transition"
            >
              <span className="truncate">{t.label}</span>
              <ChevronRight className="size-3.5 text-[color:var(--warm-ink)]/40" />
            </Link>
          </li>
        ))}
      </ul>
    </article>
  );
});

/* ────────── Empty block ────────── */

const EmptyBlock = memo(function EmptyBlock({
  icon: Icon, title, body, ctaTo, ctaLabel, className,
}: { icon: LucideIcon; title: string; body: string; ctaTo?: string; ctaLabel?: string; className?: string }) {
  return (
    <div className={`mt-6 rounded-3xl border border-dashed border-black/10 p-8 text-center bg-[color:var(--warm-bg)]/60 ${className ?? ""}`}>
      <div
        className="mx-auto size-14 rounded-2xl grid place-items-center"
        style={{ background: "color-mix(in oklab, var(--a-lavender) 35%, white)" }}
        aria-hidden="true"
      >
        <Icon className="size-6 text-[color:var(--warm-ink)]" strokeWidth={2.2} />
      </div>
      <h3 className="mt-4 font-heading text-lg font-extrabold text-[color:var(--warm-ink)]">{title}</h3>
      <p className="mt-1.5 text-sm text-[color:var(--warm-ink)]/65 max-w-md mx-auto">{body}</p>
      {ctaTo && ctaLabel && (
        <Link
          to={ctaTo as any}
          className="mk-press mt-5 inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[color:var(--warm-ink)] text-white font-semibold text-[13px]"
        >
          <Plus className="size-4" /> {ctaLabel}
        </Link>
      )}
    </div>
  );
});
