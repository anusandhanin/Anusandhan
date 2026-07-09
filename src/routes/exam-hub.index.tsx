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
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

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
  component: ExamHubLanding,
});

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

        {/* --- AI Insights -------------------------------------------- */}
        <Section
          title="AI Insights"
          subtitle="Signals surfaced from live recruitment data"
          icon={Sparkles}
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {AI_INSIGHTS.map((i) => (
              <InsightPill key={i.id} insight={i} />
            ))}
          </div>
        </Section>


        {/* --- 1. Latest Notifications --------------------------------- */}
        <Section
          title="Latest Notifications"
          subtitle="What changed today across your exams"
          action={<TextLink to="/exam-hub">View all</TextLink>}
          icon={Bell}
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {NOTIFICATIONS.slice(0, 4).map((n) => (
              <NotificationCard key={n.id} n={n} />
            ))}
          </div>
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

function Section({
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
}

function TextLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:opacity-80"
    >
      {children} <ArrowRight className="size-3.5" />
    </Link>
  );
}

function NotificationCard({ n }: { n: Notification }) {
  const exam = EXAMS.find((e) => e.id === n.examId);
  return (
    <Link
      to="/exam-hub/$examId"
      params={{ examId: n.examId }}
      className="group relative flex flex-col gap-3 rounded-2xl border border-border/60 bg-card/70 p-4 shadow-soft backdrop-blur transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-brand"
    >
      {n.unread && (
        <span className="absolute right-3 top-3 size-2 rounded-full bg-primary" aria-label="Unread" />
      )}
      <div className="flex items-center gap-2">
        <div className="grid size-8 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
          <Bell className="size-4" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {exam?.name ?? "Exam"} · {n.category}
          </div>
        </div>
      </div>
      <div className="text-sm font-medium leading-snug text-foreground line-clamp-2">
        {n.title}
      </div>
      <div className="mt-auto flex items-center justify-between text-xs text-muted-foreground">
        <span>{n.timestamp}</span>
        <ArrowRight className="size-3.5 opacity-0 transition group-hover:opacity-100" />
      </div>
    </Link>
  );
}

function EmptyPanel({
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
}

function ExamCard({ exam: e, accent = false }: { exam: ExamInfo; accent?: boolean }) {
  const tags = examTags(e);
  return (
    <Link
      to="/exam-hub/$examId"
      params={{ examId: e.id }}
      className={`group relative flex flex-col gap-4 overflow-hidden rounded-3xl border p-5 shadow-soft backdrop-blur transition hover:-translate-y-0.5 hover:shadow-brand ${
        accent
          ? "border-primary/30 bg-gradient-to-br from-card/80 via-card/60 to-accent/50 hover:border-primary/50"
          : "border-border/60 bg-card/70 hover:border-primary/40"
      }`}
    >
      {accent && (
        <div className="pointer-events-none absolute -right-8 -top-8 size-32 rounded-full bg-primary/10 blur-2xl" />
      )}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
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

      <div className="mt-auto flex items-center justify-between border-t border-border/60 pt-3 text-xs">
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <Calendar className="size-3.5" />
          {e.frequency.split("(")[0].trim()}
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-primary">
          Open <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}

function TrendingCard({ exam: e }: { exam: ExamInfo }) {
  return (
    <Link
      to="/exam-hub/$examId"
      params={{ examId: e.id }}
      className="group relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-border/60 bg-card/70 p-4 shadow-soft backdrop-blur transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-brand"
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
    </Link>
  );
}
