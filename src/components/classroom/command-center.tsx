import { memo, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  Sparkles, PlayCircle, Flame, Timer, TrendingUp, ArrowRight, Rocket,
  NotebookPen, Target, Layers, ScrollText, Check, Compass, RefreshCw,
  Wand2, BookOpen, MessageCircle, GraduationCap, Plus, Clock,
} from "lucide-react";
import { Reveal } from "@/lib/motion";
import type { SubjectGroup, TopicSummary } from "@/lib/study-hub";
import type { StudyHub, StudyHubStage } from "@/lib/study-hubs";
import type { LastChapter } from "@/lib/classroom-context";
import {
  AppCard, AppMetricCard, AppStatGrid, AppEmptyState, AppButton,
} from "@/components/app/ui";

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

const SectionEyebrow = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
    <span className="size-1.5 rounded-full bg-foreground/40" />
    {children}
  </span>
);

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
    <div className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-10 space-y-10 sm:space-y-12">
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
      <AppCard as="section" emphasis="raised" padding="lg" className="px-6 sm:px-10 py-10 sm:py-12">
        <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] items-start">
          <div className="min-w-0">
            <SectionEyebrow>Classroom · Today</SectionEyebrow>
            <h1 className="mt-4 font-heading font-semibold tracking-[-0.02em] leading-[1.05] text-foreground text-[clamp(2rem,5vw,3.5rem)]">
              {greeting()}, <span className="text-foreground/70">{name}</span>.
            </h1>
            <p className="mt-4 text-[17px] text-muted-foreground max-w-xl leading-relaxed">
              Ready to continue your preparation? A calm 25-minute session today keeps momentum.
            </p>
          </div>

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

        <AppStatGrid className="mt-10 grid-cols-2 md:grid-cols-4">
          <AppMetricCard
            label="Today's study"
            value={studyMinutes > 0 ? `${studyMinutes}m` : "—"}
            icon={<Timer className="size-4" />}
          />
          <AppMetricCard
            label="Learning streak"
            value={`${streak}d`}
            icon={<Flame className="size-4" />}
          />
          <AppMetricCard
            label="Overall mastery"
            value={avgMastery > 0 ? `${avgMastery}%` : "—"}
            icon={<TrendingUp className="size-4" />}
          />
          <AppMetricCard
            label="Current exam"
            value={currentExam ?? "Not set"}
            icon={<GraduationCap className="size-4" />}
          />
        </AppStatGrid>
      </AppCard>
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
    <AppCard padding="lg" hoverLift className="flex flex-col">
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        <PlayCircle className="size-3.5" />
        Continue learning
      </div>

      {subject && (
        <div className="mt-4 text-[13px] font-semibold text-foreground/80">{subject}</div>
      )}
      {chapter && (
        <div className="text-[12px] text-muted-foreground">{chapter}</div>
      )}
      <h2 className="mt-1 font-heading text-[24px] sm:text-[28px] leading-tight font-semibold tracking-[-0.01em] text-foreground">
        {title}
      </h2>

      <div className="mt-5">
        <div className="flex items-baseline justify-between">
          <span className="font-heading text-2xl font-semibold tabular-nums text-foreground">
            {pct}%
          </span>
          <span className="text-[12px] font-medium text-muted-foreground">Complete</span>
        </div>
        <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full bg-foreground/80 transition-[width] duration-700"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {estRemaining != null && (
        <div className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
          <Clock className="size-3.5" />
          Est. remaining · {estRemaining} min
        </div>
      )}

      <AppButton asChild className="mt-6 w-full h-12 rounded-full text-[15px]">
        <Link
          to="/classroom/$chapter"
          params={{ chapter: slug }}
          search={{ stage: stage as StudyHubStage }}
        >
          <PlayCircle className="size-4" /> Resume learning
        </Link>
      </AppButton>
    </AppCard>
  );
});

const FirstChapterCard = memo(function FirstChapterCard() {
  return (
    <AppCard padding="lg" className="text-center">
      <div className="mx-auto size-14 rounded-2xl grid place-items-center bg-muted text-muted-foreground">
        <Rocket className="size-6" strokeWidth={2} />
      </div>
      <h3 className="mt-4 font-heading text-lg font-semibold text-foreground">
        Start your first chapter.
      </h3>
      <p className="mt-1.5 text-[13px] text-muted-foreground leading-relaxed">
        Upload a PDF or pick from the syllabus — Anusandhan builds notes, quizzes and flashcards around it.
      </p>
      <AppButton asChild className="mt-5 h-11 rounded-full">
        <Link to="/study-hub/new">
          <Plus className="size-4" /> Start a chapter
        </Link>
      </AppButton>
    </AppCard>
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
      <AppCard as="section" id="today-mission" padding="lg">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <SectionEyebrow>Today's mission</SectionEyebrow>
            <h2 className="mt-3 font-heading text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-foreground">
              {hub?.subject ? `Push ${hub.subject} forward.` : "Four small wins today."}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Est. <span className="font-semibold text-foreground">{Math.floor(total / 60)}h {total % 60}m</span>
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
                className="group flex items-center gap-3 rounded-2xl border border-border/60 bg-card hover:bg-muted/40 hover:border-border transition p-3 sm:p-4"
              >
                <span
                  className={`shrink-0 size-9 rounded-xl grid place-items-center ${item.done ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" : "bg-muted text-muted-foreground"}`}
                  aria-hidden="true"
                >
                  {item.done
                    ? <Check className="size-4" strokeWidth={3} />
                    : <item.icon className="size-4" strokeWidth={2} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className={`font-semibold text-[15px] ${item.done ? "line-through text-muted-foreground" : "text-foreground"}`}>
                    {item.label}
                  </div>
                  <div className="text-[12px] text-muted-foreground">{item.minutes} min</div>
                </div>
                <ArrowRight className="size-4 text-muted-foreground/60 group-hover:translate-x-0.5 group-hover:text-foreground transition" />
              </Link>
            </li>
          ))}
        </ul>
      </AppCard>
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
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="fill-none stroke-muted" />
        <circle
          cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke}
          className="fill-none stroke-foreground/80 transition-[stroke-dashoffset] duration-700"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center font-heading font-semibold text-foreground">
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
            <SectionEyebrow>Your subjects</SectionEyebrow>
            <h2 className="mt-3 font-heading text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-foreground">
              Every subject, one workspace.
            </h2>
            <p className="mt-2 text-sm text-muted-foreground max-w-xl">
              Progress, confidence and your next recommended action — for every subject you're studying.
            </p>
          </div>
          <AppButton asChild variant="outline" className="h-10 rounded-full">
            <Link to="/study-hub/new">
              <Plus className="size-4" /> New subject
            </Link>
          </AppButton>
        </div>

        {!subjects || subjects.length === 0 ? (
          <AppEmptyState
            className="mt-6"
            icon={<Compass className="size-6" />}
            title="No active subject yet."
            description="Import your syllabus or create your first subject — Anusandhan will organize chapters, notes and quizzes for you."
            primaryAction={
              <AppButton asChild className="rounded-full">
                <Link to="/study-hub/new">Create a subject</Link>
              </AppButton>
            }
          />
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {subjects.slice(0, 6).map((g) => (
              <SubjectCard key={g.subject} group={g} />
            ))}
          </div>
        )}
      </section>
    </Reveal>
  );
});

const SubjectCard = memo(function SubjectCard({ group }: { group: SubjectGroup }) {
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
    <AppCard as="article" padding="lg" hoverLift className="flex flex-col">
      <div className="flex items-center gap-3">
        <span className="size-11 rounded-2xl grid place-items-center bg-muted text-muted-foreground" aria-hidden="true">
          <BookOpen className="size-5" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-heading font-semibold text-foreground truncate">{group.subject}</div>
          <div className="text-[12px] text-muted-foreground">{group.topics.length} chapters</div>
        </div>
      </div>

      <div className="mt-5">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] uppercase tracking-[0.14em] font-semibold text-muted-foreground">
            Completion
          </span>
          <span className="font-heading font-semibold tabular-nums text-foreground">{completion}%</span>
        </div>
        <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
          <div className="h-full rounded-full bg-foreground/80 transition-[width] duration-700" style={{ width: `${completion}%` }} />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-[0.14em] font-semibold text-muted-foreground">
          Mastery
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="font-heading font-semibold tabular-nums text-foreground">{mastery}%</span>
          <span className="text-[10px] uppercase tracking-[0.14em] font-semibold text-muted-foreground">{confidence}</span>
        </span>
      </div>

      {weakList.length > 0 && (
        <div className="mt-4">
          <div className="text-[11px] uppercase tracking-[0.14em] font-semibold text-muted-foreground">
            Weak topics
          </div>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {weakList.map((t) => (
              <li
                key={t.key}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium bg-muted text-foreground/80"
              >
                {t.label}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5 rounded-2xl border border-border/60 bg-muted/40 p-3">
        <div className="text-[11px] uppercase tracking-[0.14em] font-semibold text-muted-foreground">
          Next
        </div>
        <div className="mt-1 text-[13px] font-semibold text-foreground truncate">
          {next ? `Review ${next.label}` : "Start a chapter"}
        </div>
      </div>

      {next && (
        <AppButton asChild className="mt-4 h-10 rounded-full">
          <Link
            to="/classroom/$chapter"
            params={{ chapter: slugFrom(next.label) }}
            search={{ stage: "learn" }}
          >
            Resume <ArrowRight className="size-3.5" />
          </Link>
        </AppButton>
      )}
    </AppCard>
  );
});

/* ────────── 4 · Raman Recommendations ────────── */

type Rec = {
  title: string;
  reason: string;
  minutes: number;
  cta: string;
  icon: LucideIcon;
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
        icon: RefreshCw,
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
          icon: Layers,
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
        icon: Target,
        to: "/quizzes",
      });
    }
    if (out.length < 3) {
      out.push({
        title: "Ask Raman what to study next",
        reason: "Your tutor already sees today's mission and your weak topics.",
        minutes: 5,
        cta: "Ask Raman",
        icon: MessageCircle,
        to: "/raman",
      });
    }
    return out.slice(0, 3);
  }, [weakTopics, last, hubs]);

  return (
    <Reveal delay={140}>
      <AppCard as="section" padding="lg">
        <div className="flex items-center justify-between">
          <div>
            <SectionEyebrow>Raman recommends</SectionEyebrow>
            <h2 className="mt-3 font-heading text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-foreground">
              Your mentor's next moves.
            </h2>
            <p className="mt-2 text-sm text-muted-foreground max-w-xl">
              Every suggestion comes with the reason and how long it should take.
            </p>
          </div>
          <Wand2 className="size-5 text-muted-foreground/60" aria-hidden="true" />
        </div>

        {recs.length === 0 ? (
          <AppEmptyState
            className="mt-6"
            icon={<Sparkles className="size-6" />}
            title="No recommendations yet."
            description="Complete today's mission and Raman will personalise your next steps."
            primaryAction={
              <AppButton asChild className="rounded-full">
                <Link to="/raman">Talk to Raman</Link>
              </AppButton>
            }
          />
        ) : (
          <ul className="mt-6 grid gap-3 md:grid-cols-3">
            {recs.map((r) => (
              <li key={r.title} className="h-full">
                <AppCard as="article" padding="md" hoverLift className="h-full flex flex-col">
                  <span className="size-10 rounded-2xl grid place-items-center bg-muted text-muted-foreground" aria-hidden="true">
                    <r.icon className="size-5" strokeWidth={2} />
                  </span>
                  <h3 className="mt-4 font-heading text-[16px] font-semibold text-foreground leading-snug">
                    {r.title}
                  </h3>
                  <div className="mt-3">
                    <div className="text-[10px] uppercase tracking-[0.14em] font-semibold text-muted-foreground">Why</div>
                    <p className="mt-1 text-[13px] text-muted-foreground leading-relaxed">
                      {r.reason}
                    </p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
                    <Clock className="size-3.5" /> {r.minutes} min
                  </div>
                  <AppButton asChild className="mt-5 h-10 rounded-full">
                    <Link to={r.to} params={r.params} search={r.search}>
                      {r.cta} <ArrowRight className="size-3.5" />
                    </Link>
                  </AppButton>
                </AppCard>
              </li>
            ))}
          </ul>
        )}
      </AppCard>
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
      <AppCard as="section" padding="lg">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] items-center">
          <div>
            <SectionEyebrow>Learning streak</SectionEyebrow>
            <div className="mt-3 flex items-baseline gap-3">
              <div className="font-heading text-[56px] leading-none font-semibold tabular-nums text-foreground">
                {streak}
              </div>
              <div className="font-heading text-lg font-semibold text-muted-foreground">
                {streak === 1 ? "day" : "days"}
              </div>
              <Flame className="size-7 text-muted-foreground ml-1" aria-hidden="true" />
            </div>
            <p className="mt-4 text-sm text-muted-foreground max-w-sm">
              {toGo === 0
                ? <>You just hit <span className="font-semibold text-foreground">{nextMilestone} days</span>. Beautiful.</>
                : <><span className="font-semibold text-foreground">{toGo} {toGo === 1 ? "day" : "days"}</span> to your next milestone — {nextMilestone} days.</>}
            </p>
            <div className="mt-4 inline-flex items-center gap-2 text-[12px] font-medium text-muted-foreground">
              <TrendingUp className="size-3.5" /> Best streak · {best} {best === 1 ? "day" : "days"}
            </div>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-[0.14em] font-semibold text-muted-foreground">
              Last 7 days
            </div>
            <ul className="mt-3 grid grid-cols-7 gap-2" aria-label="Last 7 days">
              {days.map((d) => (
                <li key={d.key} className="text-center">
                  <div
                    className={`mx-auto size-10 rounded-2xl grid place-items-center font-bold text-[12px] transition ${
                      d.active
                        ? "bg-foreground text-background"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {d.active ? <Flame className="size-4" /> : "·"}
                  </div>
                  <div className="mt-1 text-[10px] font-semibold text-muted-foreground">{d.label}</div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </AppCard>
    </Reveal>
  );
});
