import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { lazy, Suspense, useEffect } from "react";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter as Footer } from "@/components/site/footer";
import { findExam, type ExamInfo } from "@/lib/exam-catalog";
import {
  ArrowRight, Calendar, ClipboardList, GraduationCap, IndianRupee, ListChecks,
  ShieldCheck, Target, Users,
} from "lucide-react";
import {
  ExamHubShell, EXAM_SECTIONS, isExamSection, type ExamSection,
} from "@/components/exam-hub/workspace-shell";
import { EmbeddedProvider } from "@/lib/embedded-context";
import { useExams, useSelectedExam, useSetSelectedExam } from "@/lib/exam-context";
import { ExamReadinessDashboard } from "@/components/exam-hub/readiness-dashboard";
import { SyllabusIntelligenceView } from "@/components/exam-hub/syllabus-view";
import { ExamDashboardHero } from "@/components/exam-hub/dashboard-hero";
import { TodaysMission } from "@/components/exam-hub/todays-mission";
import { UpcomingExamsList } from "@/components/exam-hub/upcoming-exams-list";
import { ExamCalendar } from "@/components/exam-hub/exam-calendar";
import { ExamTimeline } from "@/components/exam-hub/exam-timeline";
import { PyqIntelligencePanel } from "@/components/exam-hub/pyq-intelligence-panel";
import { CutoffPanel } from "@/components/exam-hub/cutoff-panel";
import { VacancyPanel } from "@/components/exam-hub/vacancy-panel";
import { RoadmapView } from "@/components/exam-hub/roadmap-view";
import { AiInsightsPanel } from "@/components/exam-hub/ai-insights-panel";
import { BookmarksPanel } from "@/components/exam-hub/bookmarks-panel";
import { EligibilityChecker } from "@/components/exam-hub/eligibility-checker";
import { AlternativeExamsPanel } from "@/components/exam-hub/alternative-exams-panel";
import { ReadinessProjectionPanel } from "@/components/exam-hub/readiness-projection";
import { MockTestsHeroCard } from "@/components/mock-tests/mock-tests-hero-card";



// Embedded section components — reused verbatim from their canonical routes
// so we don't duplicate any feature code. Rendered inside the Exam Hub
// workspace shell so the student never leaves the exam context.
const PyqIndex             = lazy(() => import("@/routes/_authenticated/pyqs").then((m) => ({ default: m.PyqIndex })));
const MockTestStudio       = lazy(() => import("@/routes/_authenticated/ai.mock-tests").then((m) => ({ default: m.MockTestStudio })));
const LibraryPage          = lazy(() => import("@/routes/_authenticated/library").then((m) => ({ default: m.LibraryPage })));
const ProgressReport       = lazy(() => import("@/routes/_authenticated/analytics").then((m) => ({ default: m.ProgressReport })));
const NotificationSettings = lazy(() => import("@/routes/_authenticated/settings.notifications").then((m) => ({ default: m.NotificationSettings })));

function EmbeddedFallback() {
  return (
    <div className="rounded-2xl bg-canvas-bg-alt/60 p-8 text-center text-sm text-canvas-ink/60">
      Loading workspace…
    </div>
  );
}

export const Route = createFileRoute("/exam-hub/$examId")({
  validateSearch: (raw: Record<string, unknown>): { section: ExamSection } => ({
    section: isExamSection(raw.section) ? raw.section : "dashboard",
  }),
  loader: ({ params }) => {
    const exam = findExam(params.examId);
    if (!exam) throw notFound();
    return { exam };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Exam not found — Anusandhan" }, { name: "robots", content: "noindex" }] };
    const { exam } = loaderData;
    return {
      meta: [
        { title: `${exam.name} — ${exam.fullName} | Anusandhan` },
        { name: "description", content: `${exam.tagline} Pattern, syllabus, dates and preparation strategy for ${exam.name}.` },
        { property: "og:title", content: `${exam.name} — ${exam.fullName}` },
        { property: "og:description", content: exam.tagline },
      ],
    };
  },
  notFoundComponent: () => (
    <div className="min-h-dvh bg-canvas-bg text-canvas-ink">
      <SiteHeader />
      <div className="max-w-3xl mx-auto px-6 py-24 text-center">
        <h1 className="font-heading text-3xl font-bold">Exam not found</h1>
        <p className="mt-3 text-canvas-ink/60">We couldn't find that exam.</p>
        <Link
          to="/exam-hub"
          className="mt-6 inline-flex items-center gap-2 h-11 px-5 rounded-full bg-canvas-ink text-canvas-bg text-sm font-semibold hover:bg-canvas-ink/90 transition"
        >
          Back to Exam Hub <ArrowRight className="size-4" />
        </Link>
      </div>
      <Footer />
    </div>
  ),
  errorComponent: ({ error }) => (
    <div className="min-h-dvh grid place-items-center px-6 bg-canvas-bg text-canvas-ink">
      <p className="text-canvas-ink/60">{error.message}</p>
    </div>
  ),
  component: ExamWorkspace,
});

function ExamWorkspace() {
  const { exam } = Route.useLoaderData();
  const { section } = Route.useSearch();
  const sectionMeta = EXAM_SECTIONS.find((s) => s.id === section)!;
  useSyncGlobalExam(exam);



  return (
    <div className="min-h-dvh bg-canvas-bg text-canvas-ink">
      <SiteHeader />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <ExamHubShell
          examId={exam.id}
          examName={exam.name}
          examSubtitle={exam.fullName}
          section={section}
        >
          <div className="mb-8">
            <Link
              to="/exam-hub"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-canvas-ink/60 hover:text-canvas-ink transition"
            >
              ← All exams
            </Link>
            <div className="mt-3 flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-canvas-bg-alt text-canvas-ink">
                <sectionMeta.icon className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-[0.2em] font-semibold text-canvas-ink/60">
                  {sectionMeta.label}
                </div>
                <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-canvas-ink">
                  {exam.name}
                </h1>
              </div>
            </div>
          </div>

          {section === "dashboard"       && <DashboardSection exam={exam} />}
          {section === "overview"        && <OverviewSection exam={exam} />}
          {section === "eligibility"     && <EligibilitySection exam={exam} />}
          {section === "syllabus"        && <SyllabusSection exam={exam} />}
          {section === "pyqs"            && (
            <div className="space-y-6">
              <PyqIntelligencePanel exam={exam} />
              <EmbeddedSection title="PYQ Practice"><PyqIndex /></EmbeddedSection>
            </div>
          )}
          {section === "mocks"           && <EmbeddedSection title="Mock Tests"><MockTestStudio /></EmbeddedSection>}
          {section === "current-affairs" && <EmbeddedSection title="Current Affairs"><LibraryPage /></EmbeddedSection>}
          {section === "resources"       && <EmbeddedSection title="Resources"><LibraryPage /></EmbeddedSection>}
          {section === "analytics"       && <EmbeddedSection title="Analytics"><ProgressReport /></EmbeddedSection>}
          {section === "notifications"   && <EmbeddedSection title="Notifications"><NotificationSettings /></EmbeddedSection>}
          {section === "upcoming"        && <UpcomingExamsList exam={exam} />}
          {section === "calendar"        && <ExamCalendar exam={exam} />}
          {section === "timeline"        && <ExamTimeline exam={exam} />}
          {section === "cutoffs"         && <CutoffPanel exam={exam} />}
          {section === "vacancies"       && <VacancyPanel exam={exam} />}
          {section === "roadmap"         && <RoadmapView exam={exam} />}
          {section === "insights"        && <AiInsightsPanel exam={exam} />}
          {section === "bookmarks"       && <BookmarksPanel exam={exam} />}
        </ExamHubShell>
      </main>
      <Footer />
    </div>
  );
}

/* ────────── section renderers ────────── */

function DashboardSection({ exam }: { exam: ExamInfo }) {
  const { exam: dbExam } = useSelectedExam();
  return (
    <div className="space-y-10">
      {/* Hero — exam + readiness identity */}
      <ExamDashboardHero exam={exam} />

      {/* Primary action — one CTA, two supporting links */}
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/classroom"
          className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-canvas-ink text-canvas-bg text-sm font-semibold hover:bg-canvas-ink/90 transition"
        >
          Start today's prep <ArrowRight className="size-4" />
        </Link>
        <Link
          to="/exam-hub/$examId"
          params={{ examId: exam.id }}
          search={{ section: "syllabus" }}
          className="inline-flex items-center gap-2 h-12 px-5 rounded-full text-sm font-medium text-canvas-ink hover:bg-canvas-bg-alt/70 transition"
        >
          View syllabus
        </Link>
        <Link
          to="/exam-hub/$examId"
          params={{ examId: exam.id }}
          search={{ section: "roadmap" }}
          className="inline-flex items-center gap-2 h-12 px-5 rounded-full text-sm font-medium text-canvas-ink hover:bg-canvas-bg-alt/70 transition"
        >
          See roadmap
        </Link>
      </div>

      {/* Readiness + today's mission — the workspace itself */}
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <ExamReadinessDashboard syllabus={exam.syllabusOutline} />
        <TodaysMission exam={exam} />
      </div>

      {/* Projection — where you're heading */}
      <ReadinessProjectionPanel examDbId={dbExam?.id ?? null} />

      {/* Weak areas + insights — supporting context */}
      <AiInsightsPanel exam={exam} />

      {/* Upcoming mock — one row */}
      <MockTestsHeroCard variant="exam-hub" context={{ examId: exam.id, examName: exam.fullName }} />

      {/* Quiet section shortcuts — bottom of the story */}
      <section className="grid md:grid-cols-3 gap-3">
        {(["pyqs", "mocks", "current-affairs"] as ExamSection[]).map((id) => {
          const meta = EXAM_SECTIONS.find((s) => s.id === id)!;
          return (
            <Link
              key={id}
              to="/exam-hub/$examId"
              params={{ examId: exam.id }}
              search={{ section: id }}
              className="mk-lift rounded-2xl px-5 py-4 hover:bg-canvas-bg-alt/70 transition-colors"
            >
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-canvas-ink/60">
                <meta.icon className="size-3.5" />
                {meta.label}
              </div>
              <div className="mt-2 text-sm text-canvas-ink font-medium">Jump in →</div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}


function OverviewSection({ exam }: { exam: ExamInfo }) {
  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <Card icon={ClipboardList} title="Exam Pattern">
        <p className="text-sm leading-relaxed text-canvas-ink/85">{exam.pattern}</p>
      </Card>
      <Card icon={GraduationCap} title="Selection">
        <p className="text-sm leading-relaxed text-canvas-ink/85">{exam.selection}</p>
      </Card>
      <Card icon={Calendar} title="Important Dates">
        <p className="text-sm leading-relaxed text-canvas-ink/85">{exam.importantDates}</p>
      </Card>
      <Card icon={Target} title="Preparation Strategy" className="lg:col-span-2">
        <ol className="grid md:grid-cols-2 gap-3 text-sm">
          {exam.strategy.map((s, i) => (
            <li
              key={s}
              className="flex gap-3 rounded-2xl bg-canvas-bg-alt/60 p-4 text-canvas-ink/85"
            >
              <span className="size-7 rounded-full bg-canvas-ink text-canvas-bg text-xs font-semibold grid place-items-center shrink-0">
                {i + 1}
              </span>
              <span className="leading-relaxed">{s}</span>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

function EligibilitySection({ exam }: { exam: ExamInfo }) {
  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-2 gap-4">
        <Fact icon={Users} label="Qualifications" value={exam.eligibility} />
        <Fact icon={ShieldCheck} label="Age Criteria" value={exam.ageLimit} />
        <Fact icon={Calendar} label="Frequency" value={exam.frequency} />
        <Fact icon={IndianRupee} label="Application Fee" value={exam.applicationFee} />
      </div>
      <EligibilityChecker exam={exam} />
      <AlternativeExamsPanel exam={exam} />
    </div>
  );
}

function SyllabusSection({ exam }: { exam: ExamInfo }) {
  return <SyllabusIntelligenceView items={exam.syllabusOutline} />;
}


function EmbeddedSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[24px] bg-canvas-bg-alt/60 overflow-hidden">
      <div className="px-5 py-3 flex items-center gap-2">
        <div className="text-[11px] uppercase tracking-[0.2em] font-semibold text-canvas-ink/60">
          {title}
        </div>
      </div>
      <div className="p-2 sm:p-4">
        <EmbeddedProvider>
          <Suspense fallback={<EmbeddedFallback />}>{children}</Suspense>
        </EmbeddedProvider>
      </div>
    </div>
  );
}

/**
 * Sync the workspace's catalog exam into the global user_exam_selection
 * so Home, Classroom, Raman, PYQs, Mocks, etc. all pivot to this exam.
 * Best-effort: maps the static catalog id → a DB `exams` row by slug /
 * short_name / name match. No-op when no match exists (older catalog
 * entries without a DB twin).
 */
function useSyncGlobalExam(catalogExam: ExamInfo) {
  const { data: dbExams } = useExams();
  const { exam: current } = useSelectedExam();
  const { set } = useSetSelectedExam();

  useEffect(() => {
    if (!dbExams?.length) return;
    const cid = catalogExam.id.toLowerCase();
    const cname = catalogExam.name.toLowerCase();
    const cfull = catalogExam.fullName.toLowerCase();
    const match = dbExams.find((e) => {
      const slug = (e.slug ?? "").toLowerCase();
      const shortName = (e.short_name ?? "").toLowerCase();
      const name = (e.name ?? "").toLowerCase();
      return slug === cid || shortName === cname || name === cname || name === cfull;
    });
    if (!match) return;
    if (current?.id === match.id) return;
    if (set.isPending) return;
    set.mutate(match.id);
    // Only re-run when the workspace exam or the catalog changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogExam.id, dbExams, current?.id]);
}


/* ────────── primitives ────────── */

function Fact({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-canvas-bg-alt/60 p-4">
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-canvas-ink/60">
        <Icon className="size-3.5" />
        {label}
      </div>
      <div className="mt-2 text-sm text-canvas-ink leading-snug">{value}</div>
    </div>
  );
}

function Card({
  icon: Icon,
  title,
  children,
  className = "",
}: {
  icon: typeof Users;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-[28px] bg-white/80 backdrop-blur-sm ring-1 ring-canvas-hairline shadow-[0_1px_2px_oklch(0_0_0/0.04)] p-6 sm:p-8 ${className}`}
    >
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-canvas-ink/60">
        <Icon className="size-3.5" />
        {title}
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}
