import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter as Footer } from "@/components/site/footer";
import {
  EXAM_CATEGORIES,
  EXAMS,
  type ExamInfo,
  type ExamCategory,
} from "@/lib/exam-catalog";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Bookmark,
  Briefcase,
  CalendarClock,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Download,
  FileText,
  Flame,
  IndianRupee,
  LineChart,
  Newspaper,
  Play,
  Search,
  Sparkles,
  Star,
  Target,
  Timer,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { memo, useCallback, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  NotificationCard as NotificationPrimitive,
  MetricCard,
  ProgressRing,
  ContinueLearningCard,
  AIInsightCard,
  HeroCard,
  CategoryChip,
  type Tone,
} from "@/components/cards";
import { cn } from "@/lib/utils";
import { ExamDrawerProvider, useExamDrawer } from "@/components/exam-hub/exam-detail-drawer";

// ---------------------------------------------------------------------------
// Mock intelligence data (presentation-only)
// ---------------------------------------------------------------------------

type OpenApplication = {
  id: string;
  examId: string;
  organization: string;
  lastDate: string;
  daysLeft: number;
  vacancies: string;
  qualification: string;
  ageLimit: string;
  salary: string;
  scope: "National" | "State";
};

const OPEN_APPLICATIONS: OpenApplication[] = [
  { id: "app-ssc-cgl", examId: "ssc-cgl", organization: "Staff Selection Commission", lastDate: "24 Jul 2026", daysLeft: 15, vacancies: "17,727", qualification: "Bachelor's Degree", ageLimit: "18–32", salary: "₹25,500 – ₹1,51,100", scope: "National" },
  { id: "app-ibps-po", examId: "ibps-po", organization: "IBPS", lastDate: "21 Jul 2026", daysLeft: 12, vacancies: "4,455", qualification: "Any Graduate", ageLimit: "20–30", salary: "₹52,000 – ₹85,000", scope: "National" },
  { id: "app-rpsc-ras", examId: "rpsc-ras", organization: "Rajasthan Public Service Commission", lastDate: "12 Jul 2026", daysLeft: 3, vacancies: "733", qualification: "Bachelor's Degree", ageLimit: "21–40", salary: "₹56,100 – ₹1,77,500", scope: "State" },
  { id: "app-rrb-ntpc", examId: "rrb-ntpc", organization: "Railway Recruitment Board", lastDate: "10 Jul 2026", daysLeft: 1, vacancies: "11,558", qualification: "12th / Graduate", ageLimit: "18–33", salary: "₹19,900 – ₹63,200", scope: "National" },
  { id: "app-upsc-cse", examId: "upsc-cse", organization: "Union Public Service Commission", lastDate: "11 Aug 2026", daysLeft: 33, vacancies: "1,056", qualification: "Any Graduate", ageLimit: "21–32", salary: "₹56,100 – ₹2,50,000", scope: "National" },
  { id: "app-sbi-clerk", examId: "sbi-clerk", organization: "State Bank of India", lastDate: "18 Jul 2026", daysLeft: 9, vacancies: "5,180", qualification: "Any Graduate", ageLimit: "20–28", salary: "₹26,000 – ₹42,000", scope: "National" },
];

type UpcomingExam = {
  id: string;
  name: string;
  organization: string;
  expectedMonth: string;
  expectedVacancy: string;
  lastYearVacancy: string;
  probability: number;
};

const UPCOMING: UpcomingExam[] = [
  { id: "u1", name: "SSC CHSL 2026", organization: "SSC", expectedMonth: "Aug 2026", expectedVacancy: "~5,500", lastYearVacancy: "4,592", probability: 92 },
  { id: "u2", name: "RBI Grade B", organization: "Reserve Bank of India", expectedMonth: "Sep 2026", expectedVacancy: "~250", lastYearVacancy: "222", probability: 88 },
  { id: "u3", name: "NABARD Grade A", organization: "NABARD", expectedMonth: "Sep 2026", expectedVacancy: "~150", lastYearVacancy: "150", probability: 85 },
  { id: "u4", name: "AFCAT 02/2026", organization: "Indian Air Force", expectedMonth: "Aug 2026", expectedVacancy: "~300", lastYearVacancy: "317", probability: 95 },
  { id: "u5", name: "CAPF (AC)", organization: "UPSC", expectedMonth: "Oct 2026", expectedVacancy: "~500", lastYearVacancy: "506", probability: 78 },
];

type RecentRelease = {
  id: string;
  name: string;
  organization: string;
  releasedDaysAgo: number;
  vacancies: string;
  qualification: string;
  salary: string;
  importance: "High" | "Medium" | "Critical";
};

const RECENT_RELEASES: RecentRelease[] = [
  { id: "r1", name: "IBPS Clerk 2026", organization: "IBPS", releasedDaysAgo: 2, vacancies: "6,128", qualification: "Any Graduate", salary: "₹19,900 – ₹47,920", importance: "Critical" },
  { id: "r2", name: "UGC NET Dec 2026", organization: "NTA", releasedDaysAgo: 4, vacancies: "N/A", qualification: "Master's Degree", salary: "JRF ₹31,000", importance: "High" },
  { id: "r3", name: "Rajasthan Patwari", organization: "RSSB", releasedDaysAgo: 6, vacancies: "2,020", qualification: "12th + CCC", salary: "₹20,800 – ₹65,900", importance: "High" },
];

type AiInsight = { id: string; label: string; value: string; icon: React.ComponentType<{ className?: string }> };
const AI_INSIGHTS: AiInsight[] = [
  { id: "i1", label: "Highest paying open now", value: "UPSC CSE · ₹2.5L max", icon: IndianRupee },
  { id: "i2", label: "Largest vacancy", value: "SSC CGL · 17,727 posts", icon: Users },
  { id: "i3", label: "Closing in 48 hrs", value: "RRB NTPC · 11,558 posts", icon: Timer },
  { id: "i4", label: "Best fit for you", value: "IBPS PO · 92% match", icon: Sparkles },
];

export const Route = createFileRoute("/exam-hub/")({
  head: () => ({
    meta: [
      { title: "Exam Hub — Your intelligent exam workspace" },
      {
        name: "description",
        content:
          "Your personal AI-powered exam workspace. Notifications, progress, mocks, PYQs and recommendations — all in one place.",
      },
      { property: "og:title", content: "Exam Hub — Anusandhan" },
      {
        property: "og:description",
        content:
          "A premium, intelligent exam workspace. Track progress, discover exams, and prep with AI guidance.",
      },
    ],
  }),
  component: ExamHubLandingWithDrawer,
});

function ExamHubLandingWithDrawer() {
  return (
    <ExamDrawerProvider>
      <ExamHubLanding />
    </ExamDrawerProvider>
  );
}

// ---------------------------------------------------------------------------
// Mock / derived data — replaces DB reads in this presentation-only redesign.
// ---------------------------------------------------------------------------

type Notification = {
  id: string;
  examId: string;
  title: string;
  category: string;
  timestamp: string;
  unread: boolean;
};

const NOTIFICATIONS: Notification[] = [
  { id: "n1", examId: "upsc-cse", title: "UPSC CSE 2026 calendar released", category: "Notification", timestamp: "2h ago", unread: true },
  { id: "n2", examId: "jee-main", title: "JEE Main Session 1 registration open", category: "Registration", timestamp: "6h ago", unread: true },
  { id: "n3", examId: "neet-ug", title: "NEET-UG syllabus revision published", category: "Syllabus", timestamp: "Yesterday", unread: false },
  { id: "n4", examId: "upsc-cse", title: "New CSAT trend analysis added", category: "Analytics", timestamp: "2d ago", unread: false },
];

const QUICK_ACTIONS = [
  { label: "PYQs", icon: FileText, to: "/pyq" },
  { label: "Today's Mock", icon: Target, to: "/ai/mock-tests" },
  { label: "Current Affairs", icon: Newspaper, to: "/current-affairs" },
  { label: "Revision", icon: BookOpen, to: "/revision" },
  { label: "Analytics", icon: LineChart, to: "/analytics" },
  { label: "Downloads", icon: Download, to: "/downloads" },
] as const;

const TAG_MAP: Record<ExamCategory, string[]> = {
  central: ["Central", "Popular"],
  state: ["State", "Regional"],
  university: ["University", "Undergrad"],
  professional: ["Professional", "Career"],
};

function examTags(exam: ExamInfo): string[] {
  const tags = [...(TAG_MAP[exam.category] ?? [])];
  if (exam.id === "upsc-cse" || exam.id === "jee-main") tags.push("Trending");
  return tags;
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

function ExamHubLanding() {
  const [query, setQuery] = useState("");

  const filteredExams = useMemo(() => {
    if (!query.trim()) return EXAMS;
    const q = query.toLowerCase();
    return EXAMS.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.fullName.toLowerCase().includes(q) ||
        e.authority.toLowerCase().includes(q),
    );
  }, [query]);

  const trending = EXAMS.slice(0, 5);
  const recommended = EXAMS.slice(1, 4);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader />

      {/* --- Sticky sub-header ------------------------------------------ */}
      <div
        className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="mx-auto grid max-w-7xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:gap-4 sm:px-6 lg:px-10">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/60 px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-soft transition hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            <span className="hidden sm:inline">Back</span>
          </Link>

          <div className="flex min-w-0 items-center gap-3">
            <div className="hidden shrink-0 sm:block">
              <span className="font-heading text-base font-bold tracking-tight">Exam Hub</span>
            </div>
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search exams, categories, PYQs…"
                className="h-10 rounded-full border-border/60 bg-card/50 pl-9 shadow-soft backdrop-blur"
                aria-label="Search exams"
              />
            </div>
          </div>

          <button
            type="button"
            aria-label="Notifications"
            className="relative inline-flex size-10 items-center justify-center rounded-full border border-border/70 bg-card/60 text-muted-foreground shadow-soft transition hover:text-foreground"
          >
            <Bell className="size-4" />
            <span className="absolute right-2 top-2 size-2 rounded-full bg-primary" />
          </button>
        </div>
      </div>

      <main className="animate-fade-in">
        {/* --- Hero strip ---------------------------------------------- */}
        <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 sm:pt-10 lg:px-10">
          <div className="flex items-center gap-2 text-xs font-semibold text-primary">
            <Sparkles className="size-3.5" /> Your intelligent exam workspace
          </div>
          <h1 className="mt-2 font-heading text-3xl font-bold tracking-tight sm:text-4xl">
            What would you like to prepare today?
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
            Live government exam intelligence — notifications, deadlines, vacancies and AI-matched opportunities in a single, focused view.
          </p>

          {/* Hero stats */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <HeroStat icon={CheckCircle2} label="Applications open" value={String(OPEN_APPLICATIONS.length)} tone="success" />
            <HeroStat icon={Timer} label="Closing this week" value={String(OPEN_APPLICATIONS.filter(a => a.daysLeft <= 7).length)} tone="warning" />
            <HeroStat icon={Zap} label="Released this week" value={String(RECENT_RELEASES.length)} tone="info" />
            <HeroStat icon={Sparkles} label="AI matches" value={String(recommended.length)} tone="brand" />
          </div>

          {/* Quick actions */}
          <div className="mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:flex-wrap sm:overflow-visible">
            {QUICK_ACTIONS.map((a) => (
              <Link
                key={a.label}
                to={a.to}
                className="group inline-flex shrink-0 snap-start items-center gap-2 rounded-2xl border border-border/60 bg-card/70 px-4 py-2.5 text-sm font-medium shadow-soft backdrop-blur transition hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary"
              >
                <a.icon className="size-4 text-muted-foreground group-hover:text-primary" />
                {a.label}
              </Link>
            ))}
          </div>
        </section>

        {/* --- Unified Exam Dashboard --------------------------------- */}
        <section className="mx-auto mt-8 max-w-7xl px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 xl:col-span-8">
              <HeroCard
                eyebrow="Your Exam Universe"
                title="Everything you're preparing for, in one view"
                description="Live tracking across notifications, deadlines, admit cards and results — sorted by AI priority."
                tone="brand"
                icon={Sparkles}
                progress={64}
                progressLabel="Overall preparation readiness"
                primaryCta={{ label: "Open my exams", to: "/exam-hub" }}
                secondaryCta={{ label: "Ask Raman", to: "/raman" }}
                media={
                  <div className="hidden sm:block">
                    <ProgressRing value={64} size={112} stroke={10} sublabel="Ready" />
                  </div>
                }
              />
            </div>
            <div className="col-span-12 xl:col-span-4 grid gap-3 content-start">
              <AIInsightCard
                title="RRB NTPC closes in 24 hours"
                reason="You're eligible and have covered 71% of the syllabus — applying now maximises expected return."
                confidence={91}
                improvement="+8% expected rank"
                cta={{ label: "Review checklist", to: "/exam-hub" }}
              />
              <ContinueLearningCard
                subject="SSC CGL"
                chapter="Quant · Time & Work"
                progress={58}
                timeLeft="12 min left"
                nextMilestone="Chapter test unlocks at 70%"
                to="/ai/tutor"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
            <MetricCard label="Applications Open" value={OPEN_APPLICATIONS.length} icon={CheckCircle2} tint="green" tooltip="Currently accepting applications" />
            <MetricCard label="Closing Soon" value={OPEN_APPLICATIONS.filter(a => a.daysLeft <= 7).length} suffix="≤7d" icon={Timer} tint="flame" tooltip="Deadlines within a week" />
            <MetricCard label="Admit Cards" value={2} icon={FileText} tint="sky" tooltip="Released this week" />
            <MetricCard label="Results" value={RECENT_RELEASES.length} icon={CheckCircle2} tint="violet" tooltip="Recent releases" />
            <MetricCard label="Upcoming" value={UPCOMING.length} icon={CalendarClock} tint="brand" tooltip="Predicted from prior cycles" />
          </div>
        </section>



        {/* --- Applications Open Now ---------------------------------- */}
        <Section
          title="Applications Open Now"
          subtitle="Every recruitment currently accepting applications"
          icon={Briefcase}
          action={<TextLink to="/exam-hub">See all</TextLink>}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...OPEN_APPLICATIONS].sort((a, b) => a.daysLeft - b.daysLeft).map((a) => (
              <ApplicationCard key={a.id} app={a} />
            ))}
          </div>
        </Section>

        {/* --- Closing Soon ------------------------------------------- */}
        <Section
          title="Closing Soon"
          subtitle="Deadlines within the next 7 days — don't miss out"
          icon={Timer}
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {OPEN_APPLICATIONS.filter((a) => a.daysLeft <= 7)
              .sort((a, b) => a.daysLeft - b.daysLeft)
              .map((a) => (
                <ClosingCard key={a.id} app={a} />
              ))}
          </div>
        </Section>

        {/* --- Recently Released -------------------------------------- */}
        <Section
          title="Recently Released"
          subtitle="Fresh recruitments from the last 7–10 days"
          icon={Zap}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {RECENT_RELEASES.map((r) => (
              <RecentCard key={r.id} r={r} />
            ))}
          </div>
        </Section>

        {/* --- Upcoming Notifications --------------------------------- */}
        <Section
          title="Upcoming Notifications"
          subtitle="Predicted from official calendars & prior cycles"
          icon={CalendarClock}
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {UPCOMING.map((u) => (
              <UpcomingCard key={u.id} u={u} />
            ))}
          </div>
        </Section>

        {/* --- AI Insights + Today's Brief ---------------------------- */}
        <Section
          title="AI Insights"
          subtitle="Signals surfaced from live recruitment data"
          icon={Sparkles}
        >
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="grid gap-3 sm:grid-cols-2">
              {AI_INSIGHTS.map((i) => (
                <InsightPill key={i.id} insight={i} />
              ))}
            </div>
            <AIDailyBriefCard />
          </div>
        </Section>




        {/* --- 1. Latest Notifications (grouped) ----------------------- */}
        <Section
          title="Latest Notifications"
          subtitle="Grouped by type — new updates rise to the top"
          action={<TextLink to="/exam-hub">View all</TextLink>}
          icon={Bell}
        >
          <NotificationGroups items={NOTIFICATIONS} />
        </Section>



        {/* --- 2. Continue Learning ------------------------------------ */}
        <Section
          title="Continue Learning"
          subtitle="Pick up right where you left off"
          icon={Play}
        >
          <EmptyPanel
            icon={Play}
            title="No active missions yet"
            description="Start a mock or open an exam workspace and your progress will appear here."
            cta={{ label: "Open a mock", to: "/ai/mock-tests" }}
          />
        </Section>

        {/* --- 3. My Exams --------------------------------------------- */}
        <Section
          title="My Exams"
          subtitle="One card per exam — your single source of truth"
          icon={Bookmark}
        >
          <EmptyPanel
            icon={Bookmark}
            title="Choose your first exam"
            description="Save an exam and it will live here — unified across notifications, PYQs, mocks and analytics."
            cta={{ label: "Discover exams", to: "/exam-hub" }}
          />
        </Section>

        {/* --- 4. AI Recommendations ----------------------------------- */}
        <Section
          title="Recommended for you"
          subtitle="Based on your preparation signals"
          icon={Sparkles}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recommended.map((e) => (
              <ExamCard key={e.id} exam={e} accent />
            ))}
          </div>
        </Section>

        {/* --- 5. Trending Exams --------------------------------------- */}
        <Section
          title="Trending exams"
          subtitle="What aspirants are exploring right now"
          icon={TrendingUp}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {trending.map((e) => (
              <TrendingCard key={e.id} exam={e} />
            ))}
          </div>
        </Section>

        {/* --- 6. Browse by Category ----------------------------------- */}
        <Section
          title="Browse by category"
          subtitle="Jump straight to the family that matters"
          icon={Compass}
        >
          <div className="flex flex-wrap gap-2">
            {EXAM_CATEGORIES.map((c) => (
              <a
                key={c.id}
                href={`#cat-${c.id}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-4 py-2 text-sm font-medium shadow-soft backdrop-blur transition hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary"
              >
                {c.label}
                <ChevronRight className="size-3.5 opacity-60" />
              </a>
            ))}
          </div>
        </Section>

        {/* --- 7. Discover Exams (deduplicated by id) ------------------ */}
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 lg:px-10">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
                <Compass className="size-3.5" /> Discover
              </div>
              <h2 className="mt-1 font-heading text-2xl font-bold tracking-tight">Discover exams</h2>
              <p className="text-sm text-muted-foreground">
                {query
                  ? `${filteredExams.length} result${filteredExams.length === 1 ? "" : "s"} for "${query}"`
                  : "Every exam, once — grouped by family, tagged for context."}
              </p>
            </div>
          </div>

          {EXAM_CATEGORIES.map((cat) => {
            const items = filteredExams.filter((e) => e.category === cat.id);
            if (query && items.length === 0) return null;
            return (
              <div key={cat.id} id={`cat-${cat.id}`} className="mb-10 scroll-mt-24">
                <div className="mb-4 flex items-baseline justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                      {cat.label}
                    </div>
                    <h3 className="mt-0.5 font-heading text-lg font-semibold tracking-tight">
                      {cat.description}
                    </h3>
                  </div>
                </div>
                {items.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-border bg-muted/40 p-8 text-center text-sm text-muted-foreground">
                    Coming soon.
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((e) => (
                      <ExamCard key={e.id} exam={e} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {query && filteredExams.length === 0 && (
            <EmptyPanel
              icon={Search}
              title="No exams matched"
              description={`Nothing found for "${query}". Try a different keyword or clear the search.`}
              cta={{ label: "Clear search", onClick: () => setQuery("") }}
            />
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

const Section = memo(function Section({
  title,
  subtitle,
  action,
  icon: Icon,
  children,
}: {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
      <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">
            {Icon ? <Icon className="size-3.5" /> : null}
            {title}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
})

const TextLink = memo(function TextLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:opacity-80"
    >
      {children} <ArrowRight className="size-3.5" />
    </Link>
  );
})

const CATEGORY_TONE: Record<string, Tone> = {
  Notification: "brand",
  Registration: "green",
  Syllabus: "sky",
  Analytics: "violet",
};

const GROUP_ORDER: { key: string; label: string }[] = [
  { key: "Registration", label: "Applications Open" },
  { key: "Notification", label: "Latest Notifications" },
  { key: "Syllabus", label: "Syllabus & Updates" },
  { key: "Analytics", label: "Analytics & Insights" },
];

/* ─────────────── AI Priority scoring ─────────────── */

type Priority = "Critical" | "High" | "Medium" | "Low";
const PRIORITY_RANK: Record<Priority, number> = { Critical: 4, High: 3, Medium: 2, Low: 1 };
const PRIORITY_TONE: Record<Priority, Tone> = {
  Critical: "rose", High: "amber", Medium: "sky", Low: "green",
};
const PRIORITY_DOT: Record<Priority, string> = {
  Critical: "🔴", High: "🟠", Medium: "🟡", Low: "🟢",
};

function scoreNotification(n: Notification): Priority {
  let s = 0;
  if (n.unread) s += 2;
  const ts = n.timestamp.toLowerCase();
  if (ts.includes("h ago") || ts.includes("min")) s += 2;
  else if (ts.includes("yesterday")) s += 1;
  if (n.category === "Registration") s += 2;
  else if (n.category === "Notification") s += 1;
  if (s >= 4) return "Critical";
  if (s === 3) return "High";
  if (s === 2) return "Medium";
  return "Low";
}

function isToday(ts: string) {
  const t = ts.toLowerCase();
  return t.includes("h ago") || t.includes("min");
}
function isThisWeek(ts: string) {
  const t = ts.toLowerCase();
  return isToday(t) || t.includes("yesterday") || /^[1-6]d ago$/.test(t);
}

/* ─────────────── Filter chip bar ─────────────── */

const FILTER_KEYS = [
  "unread", "highPriority", "today", "week",
  "openNow", "closingSoon", "results", "answerKeys",
  "bookmarked", "myExams",
] as const;
type FilterKey = typeof FILTER_KEYS[number];

const FILTER_LABELS: Record<FilterKey, string> = {
  unread: "Unread",
  highPriority: "High priority",
  today: "Today",
  week: "This week",
  openNow: "Open now",
  closingSoon: "Closing soon",
  results: "Results",
  answerKeys: "Answer keys",
  bookmarked: "Bookmarked",
  myExams: "My exams",
};

const FilterBar = memo(function FilterBar({
  active, onToggle, onClear,
}: { active: Set<FilterKey>; onToggle: (k: FilterKey) => void; onClear: () => void }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-1.5">
      {FILTER_KEYS.map((k) => {
        const on = active.has(k);
        return (
          <button
            key={k}
            type="button"
            onClick={() => onToggle(k)}
            aria-pressed={on}
            className={cn(
              "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition focus-ring",
              on
                ? "border-brand bg-brand text-brand-foreground"
                : "border-border/60 bg-card text-muted-foreground hover:text-foreground hover:border-border",
            )}
          >
            {FILTER_LABELS[k]}
          </button>
        );
      })}
      {active.size > 0 ? (
        <button
          type="button"
          onClick={onClear}
          className="ml-1 rounded-full px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
        >
          Clear
        </button>
      ) : null}
    </div>
  );
})

function applyFilters(items: Notification[], active: Set<FilterKey>): Notification[] {
  if (active.size === 0) return items;
  return items.filter((n) => {
    if (active.has("unread") && !n.unread) return false;
    if (active.has("highPriority") && PRIORITY_RANK[scoreNotification(n)] < 3) return false;
    if (active.has("today") && !isToday(n.timestamp)) return false;
    if (active.has("week") && !isThisWeek(n.timestamp)) return false;
    if (active.has("openNow") && n.category !== "Registration") return false;
    if (active.has("closingSoon") && !(n.category === "Registration" && isToday(n.timestamp))) return false;
    if (active.has("results") && n.category !== "Analytics") return false;
    if (active.has("answerKeys") && n.category !== "Syllabus") return false;
    if (active.has("bookmarked")) return false;   // no bookmark state yet
    if (active.has("myExams")) return false;      // no saved exams yet
    return true;
  });
}

const NotificationGroups = memo(function NotificationGroups({ items }: { items: Notification[] }) {
  const [active, setActive] = useState<Set<FilterKey>>(() => new Set());
  const toggle = (k: FilterKey) => {
    setActive((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k); else next.add(k);
      return next;
    });
  };
  const clear = () => setActive(new Set());

  const filtered = useMemo(() => applyFilters(items, active), [items, active]);

  const grouped = useMemo(() => {
    const map = new Map<string, Notification[]>();
    filtered.forEach((n) => {
      const list = map.get(n.category) ?? [];
      list.push(n);
      map.set(n.category, list);
    });
    // Sort each group by AI priority desc, then unread first.
    for (const list of map.values()) {
      list.sort((a, b) => {
        const pa = PRIORITY_RANK[scoreNotification(a)];
        const pb = PRIORITY_RANK[scoreNotification(b)];
        if (pa !== pb) return pb - pa;
        return Number(b.unread) - Number(a.unread);
      });
    }
    return map;
  }, [filtered]);

  const anyResults = filtered.length > 0;

  return (
    <div>
      <FilterBar active={active} onToggle={toggle} onClear={clear} />
      {!anyResults ? (
        <div className="rounded-xl border border-dashed border-border/70 bg-muted/20 px-4 py-6 text-center text-[12px] text-muted-foreground">
          No notifications match these filters.
        </div>
      ) : null}
      <div className="space-y-6">
        {GROUP_ORDER.map(({ key, label }) => {
          const rows = grouped.get(key);
          if (!rows?.length) return null;
          const unread = rows.filter((r) => r.unread).length;
          return (
            <div key={key}>
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                    {label}
                  </h3>
                  <span className="inline-flex items-center justify-center rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                    {rows.length}
                  </span>
                  {unread > 0 ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-brand">
                      <span className="size-1.5 rounded-full bg-brand" /> {unread} new
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {rows.map((n) => (
                  <NotificationRow key={n.id} n={n} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
})

const NotificationRow = memo(function NotificationRow({ n }: { n: Notification }) {
  const exam = EXAMS.find((e) => e.id === n.examId);
  const priority = scoreNotification(n);
  const tone = PRIORITY_TONE[priority];
  const { open } = useExamDrawer();
  return (
    <button
      type="button"
      onClick={() => open(n.examId)}
      className="block w-full text-left focus:outline-none"
    >
      <NotificationPrimitive
        title={n.title}
        summary={exam ? `${exam.fullName} · ${exam.authority}` : undefined}
        category={`${PRIORITY_DOT[priority]} ${priority} · ${n.category}`}
        tone={tone}
        icon={Bell}
        examBadge={exam?.name}
        countdown={n.timestamp}
        read={!n.unread}
      />
    </button>
  );
})

/* ─────────────── AI Daily Brief ─────────────── */

const AIDailyBriefCard = memo(function AIDailyBriefCard() {
  const [open, setOpen] = useState(false);
  const points: { icon: React.ComponentType<{ className?: string }>; label: string }[] = [
    { icon: Bell, label: "2 new notifications since yesterday, 1 critical." },
    { icon: Timer, label: "RRB NTPC closes in 24h — you're eligible and 71% prepared." },
    { icon: Sparkles, label: "Focus block today: Quant · Time & Work (12 min to finish)." },
    { icon: Newspaper, label: "Current affairs: RBI monetary policy — save for revision." },
    { icon: Zap, label: "Missed: IBPS Clerk notification (2 days ago). Bookmark now." },
    { icon: TrendingUp, label: "Suggested next: full mock this weekend to lock ranking." },
  ];
  const visible = open ? points : points.slice(0, 3);
  return (
    <div className="card-surface p-4">
      <div className="flex items-center gap-2">
        <CategoryChip tone="violet" icon={Sparkles}>Today's Brief</CategoryChip>
        <span className="text-[10px] font-semibold text-muted-foreground">Refreshed just now</span>
      </div>
      <ul className="mt-3 space-y-2">
        {visible.map((p, i) => (
          <li key={i} className="flex items-start gap-2 text-[12px] text-foreground">
            <p.icon className="mt-0.5 size-3.5 shrink-0 text-brand" />
            <span>{p.label}</span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline focus-ring"
      >
        {open ? "Show less" : `Show ${points.length - 3} more`}
        <ChevronRight className={cn("size-3 transition-transform", open && "rotate-90")} aria-hidden />
      </button>
    </div>
  );
})


const EmptyPanel = memo(function EmptyPanel({
  icon: Icon,
  title,
  description,
  cta,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  cta?: { label: string; to?: string; onClick?: () => void };
}) {
  return (
    <div className="rounded-3xl border border-dashed border-border/70 bg-gradient-to-br from-card/60 to-accent/40 p-8 text-center shadow-soft backdrop-blur">
      <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-card/80 text-primary shadow-soft">
        <Icon className="size-5" />
      </div>
      <div className="mt-4 font-heading text-lg font-semibold tracking-tight">{title}</div>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
      {cta ? (
        <div className="mt-4">
          {cta.to ? (
            <Link to={cta.to}>
              <Button size="sm" className="rounded-full">
                {cta.label} <ArrowRight className="ml-1 size-3.5" />
              </Button>
            </Link>
          ) : (
            <Button size="sm" className="rounded-full" onClick={cta.onClick}>
              {cta.label}
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
})

const ExamCard = memo(function ExamCard({ exam: e, accent = false }: { exam: ExamInfo; accent?: boolean }) {
  const tags = examTags(e);
  const { open } = useExamDrawer();
  return (
    <button
      type="button"
      onClick={() => open(e.id)}
      className={`group relative flex flex-col gap-4 overflow-hidden rounded-3xl border p-5 text-left shadow-soft backdrop-blur transition hover:-translate-y-0.5 hover:shadow-brand ${
        accent
          ? "border-primary/30 bg-gradient-to-br from-card/80 via-card/60 to-accent/50 hover:border-primary/50"
          : "border-border/60 bg-card/70 hover:border-primary/40"
      }`}
    >
      {accent && (
        <div className="pointer-events-none absolute -right-8 -top-8 size-32 rounded-full bg-primary/10 blur-2xl" />
      )}
      <div className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <div className="truncate font-heading text-lg font-bold tracking-tight">{e.name}</div>
          <div className="mt-0.5 truncate text-xs text-muted-foreground">{e.fullName}</div>
        </div>
        <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-accent text-accent-foreground transition group-hover:bg-primary group-hover:text-primary-foreground">
          <Target className="size-4" />
        </div>
      </div>

      <p className="line-clamp-2 text-sm leading-relaxed text-foreground/90">{e.tagline}</p>

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <Badge
              key={t}
              variant="secondary"
              className="rounded-full bg-accent/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent-foreground"
            >
              {t}
            </Badge>
          ))}
        </div>
      )}

      <div className="mt-auto flex w-full items-center justify-between border-t border-border/60 pt-3 text-xs">
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <Calendar className="size-3.5" />
          {e.frequency.split("(")[0].trim()}
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-primary">
          Open <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
})

const TrendingCard = memo(function TrendingCard({ exam: e }: { exam: ExamInfo }) {
  const { open } = useExamDrawer();
  return (
    <button
      type="button"
      onClick={() => open(e.id)}
      className="group relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-border/60 bg-card/70 p-4 text-left shadow-soft backdrop-blur transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-brand"
    >
      <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-primary">
        <Flame className="size-3" /> Trending
      </div>
      <div>
        <div className="truncate font-heading text-base font-bold tracking-tight">{e.name}</div>
        <div className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{e.fullName}</div>
      </div>
      <div className="mt-auto inline-flex items-center gap-1 text-xs font-semibold text-primary opacity-80 group-hover:opacity-100">
        Explore <ArrowRight className="size-3" />
      </div>
    </button>
  );
})

// ---------------------------------------------------------------------------
// Intelligence cards
// ---------------------------------------------------------------------------

const HeroStat = memo(function HeroStat({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  tone: "success" | "warning" | "info" | "brand";
}) {
  const toneCls: Record<typeof tone, string> = {
    success: "text-emerald-600 bg-emerald-500/10",
    warning: "text-amber-600 bg-amber-500/10",
    info: "text-sky-600 bg-sky-500/10",
    brand: "text-primary bg-primary/10",
  } as const;
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card/70 p-3 shadow-soft backdrop-blur">
      <div className={`grid size-10 place-items-center rounded-xl ${toneCls[tone]}`}>
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <div className="font-heading text-xl font-bold leading-none">{value}</div>
        <div className="mt-1 truncate text-[11px] font-medium text-muted-foreground">{label}</div>
      </div>
    </div>
  );
})

function statusFor(daysLeft: number): { label: string; cls: string } {
  if (daysLeft <= 2) return { label: "Last 48 hrs", cls: "bg-red-500/15 text-red-600 border-red-500/30" };
  if (daysLeft <= 7) return { label: "Closing soon", cls: "bg-amber-500/15 text-amber-600 border-amber-500/30" };
  return { label: "Applications open", cls: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30" };
}

const ApplicationCard = memo(function ApplicationCard({ app }: { app: OpenApplication }) {
  const exam = EXAMS.find((e) => e.id === app.examId);
  const name = exam?.name ?? app.examId.toUpperCase();
  const status = statusFor(app.daysLeft);
  return (
    <div className="group relative flex flex-col gap-4 rounded-3xl border border-border/60 bg-card/70 p-5 shadow-soft backdrop-blur transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-brand">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate font-heading text-lg font-bold tracking-tight">{name}</div>
          <div className="mt-0.5 truncate text-xs text-muted-foreground">{app.organization}</div>
        </div>
        <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${status.cls}`}>
          {status.label}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <MetaRow icon={CalendarClock} label="Last date" value={app.lastDate} />
        <MetaRow icon={Clock} label="Days left" value={`${app.daysLeft} days`} />
        <MetaRow icon={Users} label="Vacancies" value={app.vacancies} />
        <MetaRow icon={IndianRupee} label="Salary" value={app.salary} />
        <MetaRow icon={BookOpen} label="Qualification" value={app.qualification} />
        <MetaRow icon={Target} label="Age" value={app.ageLimit} />
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
        <Button size="sm" className="rounded-full">Apply Now <ArrowRight className="ml-1 size-3.5" /></Button>
        <Button size="sm" variant="outline" className="rounded-full">
          <FileText className="mr-1 size-3.5" /> Notification
        </Button>
        <Button size="sm" variant="ghost" className="rounded-full">
          <Bookmark className="size-3.5" />
        </Button>
      </div>
    </div>
  );
})

function MetaRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        <Icon className="size-3" /> {label}
      </div>
      <div className="mt-0.5 truncate text-xs font-medium text-foreground">{value}</div>
    </div>
  );
}

const ClosingCard = memo(function ClosingCard({ app }: { app: OpenApplication }) {
  const exam = EXAMS.find((e) => e.id === app.examId);
  const name = exam?.name ?? app.examId.toUpperCase();
  const urgent = app.daysLeft <= 2;
  return (
    <div className={`relative flex flex-col gap-3 rounded-2xl border p-4 shadow-soft backdrop-blur ${urgent ? "border-red-500/40 bg-red-500/5" : "border-amber-500/40 bg-amber-500/5"}`}>
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
        <Timer className={`size-3.5 ${urgent ? "text-red-600" : "text-amber-600"}`} />
        <span className={urgent ? "text-red-600" : "text-amber-600"}>
          {urgent ? "Last 48 hours" : `${app.daysLeft} days left`}
        </span>
      </div>
      <div>
        <div className="truncate font-heading text-base font-bold tracking-tight">{name}</div>
        <div className="mt-0.5 truncate text-xs text-muted-foreground">{app.organization}</div>
      </div>
      <div className="mt-auto flex items-center justify-between text-xs">
        <span className="text-muted-foreground">Last: {app.lastDate}</span>
        <Button size="sm" variant="outline" className="h-7 rounded-full text-xs">Apply</Button>
      </div>
    </div>
  );
})

const RecentCard = memo(function RecentCard({ r }: { r: RecentRelease }) {
  const importanceCls =
    r.importance === "Critical"
      ? "bg-red-500/15 text-red-600 border-red-500/30"
      : r.importance === "High"
      ? "bg-amber-500/15 text-amber-600 border-amber-500/30"
      : "bg-sky-500/15 text-sky-600 border-sky-500/30";
  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-border/60 bg-card/70 p-5 shadow-soft backdrop-blur transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-brand">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-600">
          <Zap className="size-3" /> {r.releasedDaysAgo}d ago
        </span>
        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${importanceCls}`}>
          {r.importance}
        </span>
      </div>
      <div>
        <div className="font-heading text-base font-bold tracking-tight">{r.name}</div>
        <div className="mt-0.5 truncate text-xs text-muted-foreground">{r.organization}</div>
      </div>
      <div className="grid grid-cols-3 gap-2 border-t border-border/60 pt-3 text-[11px]">
        <div><div className="text-muted-foreground">Vacancies</div><div className="font-semibold">{r.vacancies}</div></div>
        <div><div className="text-muted-foreground">Qual.</div><div className="font-semibold truncate">{r.qualification}</div></div>
        <div><div className="text-muted-foreground">Salary</div><div className="font-semibold truncate">{r.salary}</div></div>
      </div>
    </div>
  );
})

const UpcomingCard = memo(function UpcomingCard({ u }: { u: UpcomingExam }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-card/70 p-4 shadow-soft backdrop-blur transition hover:-translate-y-0.5 hover:border-primary/40">
      <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-primary">
        <CalendarClock className="size-3" /> {u.expectedMonth}
      </div>
      <div>
        <div className="truncate font-heading text-sm font-bold tracking-tight">{u.name}</div>
        <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{u.organization}</div>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-border/60 pt-2 text-[11px]">
        <div><div className="text-muted-foreground">Expected</div><div className="font-semibold">{u.expectedVacancy}</div></div>
        <div><div className="text-muted-foreground">Last year</div><div className="font-semibold">{u.lastYearVacancy}</div></div>
      </div>
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1 text-emerald-600">
          <Star className="size-3" /> {u.probability}% likely
        </div>
        <Button size="sm" variant="ghost" className="h-6 rounded-full px-2 text-[11px]">
          <Bell className="mr-1 size-3" /> Remind
        </Button>
      </div>
    </div>
  );
})

const InsightPill = memo(function InsightPill({ insight }: { insight: AiInsight }) {
  const Icon = insight.icon;
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 to-accent/40 p-4 shadow-soft backdrop-blur">
      <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{insight.label}</div>
        <div className="mt-0.5 truncate text-sm font-semibold text-foreground">{insight.value}</div>
      </div>
    </div>
  );
})
