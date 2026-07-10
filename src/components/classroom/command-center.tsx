import { memo, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  Sparkles, PlayCircle, Flame, Timer, TrendingUp, ArrowRight, Rocket,
  NotebookPen, Target, Layers, ScrollText, Check, Compass, RefreshCw,
  Wand2, BookOpen, MessageCircle, ChevronRight, GraduationCap, Plus, Clock,
} from "lucide-react";
import { Reveal } from "@/lib/motion";
import type { SubjectGroup, TopicSummary } from "@/lib/study-hub";
import type { StudyHub, StudyHubStage } from "@/lib/study-hubs";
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

const ACCENT_ROTATION = [
  "var(--a-cyan)", "var(--a-coral)", "var(--a-lime)",
  "var(--a-yellow)", "var(--a-indigo)", "var(--a-lavender)",
];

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
  const heroHub = recentHubs[0] ?? null;
  const streak = useMemo(() => computeStreak(hubs), [hubs]);
  const avgMastery = useMemo(() => {
    const arr = (subjects ?? []).map((g) => g.mastery).filter((v): v is number => v != null);
    return arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 100) : 0;
  }, [subjects]);
  const studyMinutes = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return hubs
      .filter((h) => new Date(h.lastOpenedAt).toISOString().slice(0, 10) === today)
      .reduce((s, h) => s + (h.estimatedStudyTime ?? 20), 0);
  }, [hubs]);
  const currentExam = useMemo(() => hubs.find((h) => h.exam)?.exam ?? null, [hubs]);
  const displayName = firstName(name || email);

  return (
    <div className="min-h-dvh" style={{ background: "var(--warm-bg)", color: "var(--warm-ink)" }}>
      <div className="mk-container py-8 sm:py-10 space-y-10 sm:space-y-14">
        <WelcomeHero
          name={displayName}
          hub={heroHub}
          last={last}
          streak={streak}
          studyMinutes={studyMinutes}
          avgMastery={avgMastery}
          currentExam={currentExam}
        />

        <DailyMission hub={heroHub} />

        <SubjectDashboard subjects={subjects} />

        <RecommendationsCard weakTopics={weakTopics} last={last} hubs={hubs} />

        <StreakCard streak={streak} hubs={hubs} />
      </div>
    </div>
  );
}

/* ────────── 1 · Welcome Hero (with embedded Resume) ────────── */

const WelcomeHero = memo(function WelcomeHero({
  name, hub, last, streak, studyMinutes, avgMastery, currentExam,
}: {
  name: string;
  hub: StudyHub | null;
  last: LastChapter | null;
  streak: number;
  studyMinutes: number;
  avgMastery: number;
  currentExam: string | null;
}) {
  const resumeSlug = hub?.id ?? last?.slug ?? null;
  const resumeStage = (hub?.currentStage ?? last?.stage ?? "learn") as StudyHubStage;
  const chapterLabel = hub?.title ?? last?.label ?? null;
  const subjectLabel = hub?.subject ?? null;
  const chapterMeta = hub?.chapter ?? null;
  const pct = hub ? Math.round((hub.progress ?? 0) * 100) : 0;
  const estRemaining = hub
    ? Math.max(5, Math.round((hub.estimatedStudyTime ?? 30) * (1 - (hub.progress ?? 0))))
    : null;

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

        <div className="relative grid gap-10 lg:grid-cols-[1.05fr_0.95fr] items-start">
          {/* Greeting */}
          <div className="min-w-0">
            <span className="mk-eyebrow">
              <span className="size-2 rounded-full" style={{ background: "var(--a-indigo)" }} />
              Classroom · Today
            </span>
            <h1 className="mt-4 font-heading font-extrabold tracking-[-0.03em] leading-[0.98] text-[color:var(--warm-ink)] text-[clamp(2.2rem,5.5vw,4rem)]">
              {greeting()}, <span className="italic text-[color:var(--a-indigo)]">{name}</span>.
            </h1>
            <p className="mt-4 text-[17px] sm:text-[19px] text-[color:var(--warm-ink)]/75 max-w-xl">
              Ready to continue your preparation? A calm 25-minute session today keeps momentum.
            </p>
          </div>

          {/* Embedded Resume card */}
          {resumeSlug ? (
            <ResumeCard
              slug={resumeSlug}
              stage={resumeStage}
              subject={subjectLabel}
              chapter={chapterMeta}
              title={chapterLabel ?? "Continue"}
              pct={pct}
              estRemaining={estRemaining}
            />
          ) : (
            <FirstChapterCard />
          )}
        </div>

        {/* Secondary metrics */}
        <ul className="relative mt-10 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          <HeroStat icon={Timer} label="Today's study" value={studyMinutes > 0 ? `${studyMinutes}m` : "—"} tint="var(--a-cyan)" />
          <HeroStat icon={Flame} label="Learning streak" value={`${streak}d`} tint="var(--a-coral)" />
          <HeroStat icon={TrendingUp} label="Overall mastery" value={avgMastery > 0 ? `${avgMastery}%` : "—"} tint="var(--a-lime)" />
          <HeroStat icon={GraduationCap} label="Current exam" value={currentExam ?? "Not set"} tint="var(--a-lavender)" />
        </ul>
      </section>
    </Reveal>
  );
});

const ResumeCard = memo(function ResumeCard({
  slug, stage, subject, chapter, title, pct, estRemaining,
}: {
  slug: string;
  stage: StudyHubStage;
  subject: string | null;
  chapter: string | null;
  title: string;
  pct: number;
  estRemaining: number | null;
}) {
  return (
    <div
      className="relative rounded-[28px] bg-white/95 backdrop-blur border border-black/5 p-6 sm:p-7 mk-lift"
      style={{ boxShadow: "var(--mk-shadow-3)" }}
    >
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/55">
        <PlayCircle className="size-3.5 text-[color:var(--a-indigo)]" />
        Continue learning
      </div>

      {subject && (
        <div className="mt-4 text-[13px] font-semibold text-[color:var(--warm-ink)]/70">{subject}</div>
      )}
      {chapter && (
        <div className="text-[12px] text-[color:var(--warm-ink)]/55">{chapter}</div>
      )}
      <h2 className="mt-1 font-heading text-[26px] sm:text-[30px] leading-tight font-extrabold tracking-[-0.02em] text-[color:var(--warm-ink)]">
        {title}
      </h2>

      <div className="mt-5">
        <div className="flex items-baseline justify-between">
          <span className="font-heading text-2xl font-extrabold tabular-nums text-[color:var(--warm-ink)]">
            {pct}%
          </span>
          <span className="text-[12px] font-semibold text-[color:var(--warm-ink)]/60">Complete</span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-[color:var(--warm-ink)]/8 overflow-hidden">
          <div
            className="h-full rounded-full transition-[width] duration-700"
            style={{ width: `${pct}%`, background: "var(--a-indigo)" }}
          />
        </div>
      </div>

      {estRemaining != null && (
        <div className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[color:var(--warm-ink)]/60">
          <Clock className="size-3.5" />
          Est. remaining · {estRemaining} min
        </div>
      )}

      <Link
        to="/classroom/$chapter"
        params={{ chapter: slug }}
        search={{ stage: stage as StudyHubStage }}
        className="mk-press mt-6 inline-flex items-center justify-center gap-2 w-full h-13 rounded-full bg-[color:var(--warm-ink)] text-white font-semibold text-[15px]"
        style={{ height: 52, boxShadow: "var(--mk-shadow-2)" }}
      >
        <PlayCircle className="size-4" /> Resume learning
      </Link>
    </div>
  );
});

const FirstChapterCard = memo(function FirstChapterCard() {
  return (
    <div
      className="relative rounded-[28px] bg-white/95 backdrop-blur border border-black/5 p-6 sm:p-7 text-center"
      style={{ boxShadow: "var(--mk-shadow-3)" }}
    >
      <div
        className="mx-auto size-14 rounded-2xl grid place-items-center"
        style={{ background: "color-mix(in oklab, var(--a-lavender) 40%, white)" }}
        aria-hidden="true"
      >
        <Rocket className="size-6 text-[color:var(--warm-ink)]" strokeWidth={2.2} />
      </div>
      <h3 className="mt-4 font-heading text-lg font-extrabold text-[color:var(--warm-ink)]">
        Start your first chapter.
      </h3>
      <p className="mt-1.5 text-[13px] text-[color:var(--warm-ink)]/65">
        Upload a PDF or pick from the syllabus — Anusandhan builds notes, quizzes and flashcards around it.
      </p>
      <Link
        to="/study-hub/new"
        className="mk-press mt-5 inline-flex items-center gap-2 h-12 px-5 rounded-full bg-[color:var(--warm-ink)] text-white font-semibold text-[14px]"
      >
        <Plus className="size-4" /> Start a chapter
      </Link>
    </div>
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
      <div className="mt-0.5 font-heading text-xl sm:text-2xl font-extrabold tabular-nums text-[color:var(--warm-ink)] truncate">
        {value}
      </div>
    </li>
  );
});

/* ────────── 2 · Daily Mission ────────── */

const MISSION_ITEMS: { key: string; label: string; icon: LucideIcon; minutes: number; done: boolean; to: string }[] = [
  { key: "notes",     label: "Finish today's notes",   icon: NotebookPen, minutes: 20, done: true,  to: "/notes" },
  { key: "quiz",      label: "Practice a quick quiz",  icon: Target,      minutes: 15, done: true,  to: "/quizzes" },
  { key: "flash",     label: "Review flashcards",      icon: Layers,      minutes: 25, done: true,  to: "/flashcards" },
  { key: "pyq",       label: "Solve 5 PYQs",           icon: ScrollText,  minutes: 45, done: false, to: "/exam-hub" },
];

const DailyMission = memo(function DailyMission({ hub }: { hub: StudyHub | null }) {
  const total = MISSION_ITEMS.reduce((s, i) => s + i.minutes, 0);
  const done = MISSION_ITEMS.filter((i) => i.done);
  const pct = Math.round((done.length / MISSION_ITEMS.length) * 100);
  const remaining = MISSION_ITEMS.filter((i) => !i.done).reduce((s, i) => s + i.minutes, 0);
  const remainingCount = MISSION_ITEMS.length - done.length;
  const microCopy =
    remainingCount === 0 ? "Today's mission complete. Beautiful work."
    : remainingCount === 1 ? "You're almost done — only one task left."
    : remainingCount === 2 ? "Two small wins away from a full day."
    : "Small steps build mastery.";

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
              Est. <span className="font-semibold text-[color:var(--warm-ink)]">{Math.floor(total / 60)}h {total % 60}m</span>
              {" · "}{remaining}m left · <span className="italic">{microCopy}</span>
            </p>
          </div>
          <MissionRing pct={pct} />
        </div>

        <ul className="mt-6 grid gap-2 sm:gap-3 md:grid-cols-2">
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
  const size = 84;
  const stroke = 9;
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

/* ────────── 3 · Subject Dashboard ────────── */

const SubjectDashboard = memo(function SubjectDashboard({ subjects }: { subjects: SubjectGroup[] | undefined }) {
  return (
    <Reveal delay={120}>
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
            <p className="mt-2 text-sm text-[color:var(--warm-ink)]/65 max-w-xl">
              Progress, confidence and your next recommended action — for every subject you're studying.
            </p>
          </div>
          <Link to="/study-hub/new" className="mk-press inline-flex items-center gap-2 h-11 px-4 rounded-full bg-white border border-black/5 font-semibold text-[13px] text-[color:var(--warm-ink)]">
            <Plus className="size-4" /> New subject
          </Link>
        </div>

        {!subjects || subjects.length === 0 ? (
          <EmptyBlock
            icon={Compass}
            title="No active subject yet."
            body="Import your syllabus or create your first subject — Anusandhan will organize chapters, notes and quizzes for you."
            ctaTo="/study-hub/new"
            ctaLabel="Create a subject"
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

const SubjectCard = memo(function SubjectCard({ group, tint }: { group: SubjectGroup; tint: string }) {
  const completion = Math.round(
    (group.topics.reduce((s, t) => s + (t.mastery ?? t.avgAccuracy ?? 0), 0) / Math.max(1, group.topics.length)) * 100,
  );
  const mastery = Math.round((group.mastery ?? completion / 100) * 100);
  const weakList = group.topics
    .filter((t) => (t.mastery ?? t.avgAccuracy ?? 1) < 0.6)
    .sort((a, b) => (a.mastery ?? a.avgAccuracy ?? 0) - (b.mastery ?? b.avgAccuracy ?? 0))
    .slice(0, 2);
  const next = weakList[0] ?? group.topics[0];
  const confidence = mastery >= 80 ? "Strong" : mastery >= 55 ? "Steady" : "Building";

  return (
    <article
      className="relative rounded-[28px] bg-white border border-black/5 p-6 mk-lift flex flex-col"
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
      </div>

      {/* Completion */}
      <div className="mt-5">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/55">
            Completion
          </span>
          <span className="font-heading font-extrabold tabular-nums text-[color:var(--warm-ink)]">{completion}%</span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-[color:var(--warm-ink)]/8 overflow-hidden">
          <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${completion}%`, background: tint }} />
        </div>
      </div>

      {/* Mastery */}
      <div className="mt-4 flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/55">
          Mastery
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="font-heading font-extrabold tabular-nums text-[color:var(--warm-ink)]">{mastery}%</span>
          <span className="text-[10px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/50">{confidence}</span>
        </span>
      </div>

      {/* Weak topics */}
      {weakList.length > 0 && (
        <div className="mt-4">
          <div className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/55">
            Weak topics
          </div>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {weakList.map((t) => (
              <li
                key={t.key}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold text-[color:var(--warm-ink)]/80"
                style={{ background: "color-mix(in oklab, var(--a-coral) 20%, white)" }}
              >
                {t.label}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Next + Resume */}
      <div className="mt-5 rounded-2xl border border-black/5 bg-[color:var(--warm-bg)]/60 p-3">
        <div className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/55">
          Next
        </div>
        <div className="mt-1 text-[13px] font-semibold text-[color:var(--warm-ink)] truncate">
          {next ? `Review ${next.label}` : "Start a chapter"}
        </div>
      </div>

      {next && (
        <Link
          to="/classroom/$chapter"
          params={{ chapter: slugFrom(next.label) }}
          search={{ stage: "learn" }}
          className="mk-press mt-4 inline-flex items-center justify-center gap-2 h-11 rounded-full bg-[color:var(--warm-ink)] text-white font-semibold text-[13px]"
        >
          Resume <ArrowRight className="size-3.5" />
        </Link>
      )}
    </article>
  );
});

/* ────────── 4 · Raman Recommendations ────────── */

type Rec = {
  title: string;
  reason: string;
  minutes: number;
  cta: string;
  icon: LucideIcon;
  tint: string;
  to: string;
  params?: Record<string, string>;
  search?: Record<string, string>;
};

const RecommendationsCard = memo(function RecommendationsCard({
  weakTopics, last, hubs,
}: { weakTopics: TopicSummary[]; last: LastChapter | null; hubs: StudyHub[] }) {
  const recs: Rec[] = useMemo(() => {
    const out: Rec[] = [];

    if (weakTopics[0]) {
      const mastery = Math.round(((weakTopics[0].mastery ?? weakTopics[0].avgAccuracy) ?? 0) * 100);
      out.push({
        title: `Review ${weakTopics[0].label}`,
        reason: `Quiz accuracy dropped to ${mastery}%. A focused pass will lift it back up.`,
        minutes: 15,
        cta: "Review now",
        icon: RefreshCw, tint: "var(--a-coral)",
        to: "/classroom/$chapter",
        params: { chapter: slugFrom(weakTopics[0].label) },
        search: { stage: "revise" },
      });
    }
    if (last) {
      const days = Math.max(1, Math.floor((Date.now() - last.openedAt) / 86_400_000));
      if (days >= 2) {
        out.push({
          title: `Practice flashcards for ${last.label}`,
          reason: `You haven't revised this chapter for ${days} days — memory decays without a quick loop.`,
          minutes: 12,
          cta: "Start review",
          icon: Layers, tint: "var(--a-cyan)",
          to: "/flashcards",
        });
      }
    }
    if (hubs.length >= 2) {
      out.push({
        title: "Try a timed mock test",
        reason: "You've completed multiple chapters — a mock reveals which stitches together.",
        minutes: 30,
        cta: "Start mock",
        icon: Target, tint: "var(--a-indigo)",
        to: "/quizzes",
      });
    }
    if (out.length < 3) {
      out.push({
        title: "Ask Raman what to study next",
        reason: "Your tutor already sees today's mission and your weak topics.",
        minutes: 5,
        cta: "Ask Raman",
        icon: MessageCircle, tint: "var(--a-lime)",
        to: "/raman",
      });
    }
    return out.slice(0, 3);
  }, [weakTopics, last, hubs]);

  return (
    <Reveal delay={140}>
      <section
        className="relative rounded-[32px] bg-white border border-black/5 p-6 sm:p-8"
        style={{ boxShadow: "var(--mk-shadow-2)" }}
      >
        <div className="flex items-center justify-between">
          <div>
            <span className="mk-eyebrow">
              <span className="size-2 rounded-full" style={{ background: "var(--a-indigo)" }} />
              Raman recommends
            </span>
            <h2 className="mt-3 font-heading text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[color:var(--warm-ink)]">
              Your mentor's next moves.
            </h2>
            <p className="mt-2 text-sm text-[color:var(--warm-ink)]/65 max-w-xl">
              Every suggestion comes with the reason and how long it should take.
            </p>
          </div>
          <Wand2 className="size-5 text-[color:var(--warm-ink)]/40" aria-hidden="true" />
        </div>

        {recs.length === 0 ? (
          <EmptyBlock
            icon={Sparkles}
            title="No recommendations yet."
            body="Complete today's mission and Raman will personalise your next steps."
            ctaTo="/raman"
            ctaLabel="Talk to Raman"
            className="mt-6"
          />
        ) : (
          <ul className="mt-6 grid gap-3 md:grid-cols-3">
            {recs.map((r) => (
              <li key={r.title}>
                <article
                  className="h-full flex flex-col rounded-2xl border border-black/5 hover:border-black/10 p-5 mk-lift bg-white"
                >
                  <span
                    className="size-10 rounded-2xl grid place-items-center"
                    style={{ background: `color-mix(in oklab, ${r.tint} 45%, white)` }}
                    aria-hidden="true"
                  >
                    <r.icon className="size-5 text-[color:var(--warm-ink)]" strokeWidth={2.2} />
                  </span>
                  <h3 className="mt-4 font-heading text-[17px] font-extrabold text-[color:var(--warm-ink)] leading-snug">
                    {r.title}
                  </h3>
                  <div className="mt-3">
                    <div className="text-[10px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/50">Why</div>
                    <p className="mt-1 text-[13px] text-[color:var(--warm-ink)]/70 leading-relaxed">
                      {r.reason}
                    </p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[color:var(--warm-ink)]/60">
                    <Clock className="size-3.5" /> {r.minutes} min
                  </div>
                  <Link
                    to={r.to}
                    params={r.params}
                    search={r.search}
                    className="mk-press mt-5 inline-flex items-center justify-center gap-2 h-11 rounded-full bg-[color:var(--warm-ink)] text-white font-semibold text-[13px]"
                  >
                    {r.cta} <ArrowRight className="size-3.5" />
                  </Link>
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Reveal>
  );
});

/* ────────── 5 · Learning Streak ────────── */

const StreakCard = memo(function StreakCard({ streak, hubs }: { streak: number; hubs: StudyHub[] }) {
  const days = useMemo(() => {
    const set = new Set(hubs.map((h) => new Date(h.lastOpenedAt).toISOString().slice(0, 10)));
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const key = d.toISOString().slice(0, 10);
      return { key, label: d.toLocaleDateString(undefined, { weekday: "narrow" }), active: set.has(key) };
    });
  }, [hubs]);

  const best = useMemo(() => {
    const set = new Set(hubs.map((h) => new Date(h.lastOpenedAt).toISOString().slice(0, 10)));
    let run = 0, top = 0;
    for (let i = 0; i < 90; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      if (set.has(key)) { run++; top = Math.max(top, run); }
      else run = 0;
    }
    return Math.max(top, streak);
  }, [hubs, streak]);

  const nextMilestone = streak < 3 ? 3 : streak < 7 ? 7 : streak < 14 ? 14 : streak < 30 ? 30 : streak + 10;
  const toGo = Math.max(0, nextMilestone - streak);

  return (
    <Reveal delay={160}>
      <section
        className="relative overflow-hidden rounded-[32px] p-6 sm:p-8 border border-black/5"
        style={{
          background: "linear-gradient(140deg, color-mix(in oklab, var(--a-coral) 18%, white), color-mix(in oklab, var(--a-yellow) 18%, white))",
          boxShadow: "var(--mk-shadow-2)",
        }}
      >
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] items-center">
          <div>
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
              <Flame className="size-8 text-[color:var(--a-coral)] ml-1" aria-hidden="true" />
            </div>
            <p className="mt-4 text-sm text-[color:var(--warm-ink)]/70 max-w-sm">
              {toGo === 0
                ? <>You just hit <span className="font-semibold text-[color:var(--warm-ink)]">{nextMilestone} days</span>. Beautiful.</>
                : <><span className="font-semibold text-[color:var(--warm-ink)]">{toGo} {toGo === 1 ? "day" : "days"}</span> to your next milestone — {nextMilestone} days.</>}
            </p>
            <div className="mt-4 inline-flex items-center gap-2 text-[12px] font-semibold text-[color:var(--warm-ink)]/60">
              <TrendingUp className="size-3.5" /> Best streak · {best} {best === 1 ? "day" : "days"}
            </div>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/55">
              Last 7 days
            </div>
            <ul className="mt-3 grid grid-cols-7 gap-2" aria-label="Last 7 days">
              {days.map((d) => (
                <li key={d.key} className="text-center">
                  <div
                    className="mx-auto size-10 rounded-2xl grid place-items-center font-bold text-[12px] transition"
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
          </div>
        </div>
      </section>
    </Reveal>
  );
});

/* ────────── Empty block ────────── */

const EmptyBlock = memo(function EmptyBlock({
  icon: Icon, title, body, ctaTo, ctaLabel, className,
}: { icon: LucideIcon; title: string; body: string; ctaTo?: string; ctaLabel?: string; className?: string }) {
  return (
    <div className={`rounded-3xl border border-dashed border-black/10 p-8 text-center bg-[color:var(--warm-bg)]/60 ${className ?? ""}`}>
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
          to={ctaTo}
          className="mk-press mt-5 inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[color:var(--warm-ink)] text-white font-semibold text-[13px]"
        >
          <Plus className="size-4" /> {ctaLabel}
        </Link>
      )}
    </div>
  );
});
