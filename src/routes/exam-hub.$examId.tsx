import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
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

// Embedded section components — reused verbatim from their canonical routes
// so we don't duplicate any feature code. Rendered inside the Exam Hub
// workspace shell so the student never leaves the exam context.
const PyqIndex             = lazy(() => import("@/routes/_authenticated/pyqs").then((m) => ({ default: m.PyqIndex })));
const MockTestStudio       = lazy(() => import("@/routes/_authenticated/ai.mock-tests").then((m) => ({ default: m.MockTestStudio })));
const LibraryPage          = lazy(() => import("@/routes/_authenticated/library").then((m) => ({ default: m.LibraryPage })));
const ProgressReport       = lazy(() => import("@/routes/_authenticated/analytics").then((m) => ({ default: m.ProgressReport })));
const NotificationSettings = lazy(() => import("@/routes/_authenticated/settings.notifications").then((m) => ({ default: m.NotificationSettings })));

function EmbeddedFallback() {
  return <div className="rounded-2xl border border-border/60 bg-muted/30 p-8 text-center text-sm text-muted-foreground">Loading workspace…</div>;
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
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader />
      <div className="max-w-3xl mx-auto px-6 py-24 text-center">
        <h1 className="font-heading text-3xl font-bold">Exam not found</h1>
        <p className="mt-3 text-muted-foreground">We couldn't find that exam.</p>
        <Link to="/exam-hub" className="mt-6 inline-flex items-center gap-2 h-11 px-5 rounded-full bg-primary text-primary-foreground text-sm font-semibold">Back to Exam Hub <ArrowRight className="size-4" /></Link>
      </div>
      <Footer />
    </div>
  ),
  errorComponent: ({ error }) => (
    <div className="min-h-dvh grid place-items-center px-6"><p className="text-muted-foreground">{error.message}</p></div>
  ),
  component: ExamWorkspace,
});

function ExamWorkspace() {
  const { exam } = Route.useLoaderData();
  const { section } = Route.useSearch();
  const sectionMeta = EXAM_SECTIONS.find((s) => s.id === section)!;

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8">
        <ExamHubShell
          examId={exam.id}
          examName={exam.name}
          examSubtitle={exam.fullName}
          section={section}
        >
          <div className="mb-6">
            <Link to="/exam-hub" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground">
              ← All exams
            </Link>
            <div className="mt-2 flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <sectionMeta.icon className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-widest font-bold text-primary">{sectionMeta.label}</div>
                <h1 className="font-heading text-2xl sm:text-3xl font-bold text-foreground">{exam.name}</h1>
              </div>
            </div>
          </div>

          {section === "dashboard"       && <DashboardSection exam={exam} />}
          {section === "overview"        && <OverviewSection exam={exam} />}
          {section === "eligibility"     && <EligibilitySection exam={exam} />}
          {section === "syllabus"        && <SyllabusSection exam={exam} />}
          {section === "pyqs"            && <ExternalSection title="PYQ Intelligence" desc="Topic-wise, year-wise and trend analysis lives in your PYQ workspace." to="/pyqs" cta="Open PYQs" icon={FileText} />}
          {section === "mocks"           && <ExternalSection title="Mock Tests"       desc="Resume, AI-generated, PYQ, sectional, full & adaptive mocks — all in the Mock Studio." to="/ai/mock-tests" cta="Open Mock Tests" icon={Wand2} />}
          {section === "current-affairs" && <ExternalSection title="Current Affairs"  desc="Daily, weekly and monthly updates filtered to this exam." to="/library" cta="Open Current Affairs" icon={Newspaper} />}
          {section === "resources"       && <ExternalSection title="Resources"        desc="PDFs, official notifications, reference books and study material." to="/library" cta="Open Resources" icon={FolderOpen} />}
          {section === "analytics"       && <ExternalSection title="Analytics"        desc="Readiness, accuracy, time management and weak-area trends." to="/analytics" cta="Open Analytics" icon={BarChart3} />}
          {section === "notifications"   && <ExternalSection title="Notifications"    desc="Deadline reminders, admit card, answer key, results, counselling." to="/settings/notifications" cta="Open Notifications" icon={Bell} />}
        </ExamHubShell>
      </main>
      <Footer />
    </div>
  );
}

/* ────────── section renderers ────────── */

function DashboardSection({ exam }: { exam: ExamInfo }) {
  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-border/70 bg-gradient-to-br from-indigo-50 via-card to-violet-50/60 dark:from-indigo-950/40 dark:via-card dark:to-violet-950/30 p-6">
        <div className="text-[11px] uppercase tracking-widest font-bold text-primary">Preparing for</div>
        <h2 className="mt-1 font-heading text-2xl sm:text-3xl font-extrabold">{exam.fullName}</h2>
        <p className="mt-2 text-sm text-muted-foreground max-w-2xl">{exam.tagline}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link to="/classroom" className="inline-flex items-center gap-1.5 h-11 px-5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold shadow-sm hover:brightness-110 transition">
            Start preparing <ArrowRight className="size-4" />
          </Link>
          <Link to="/exam-hub/$examId" params={{ examId: exam.id }} search={{ section: "syllabus" }} className="inline-flex items-center gap-1.5 h-11 px-5 rounded-xl bg-card border border-border text-sm font-semibold hover:bg-muted transition">
            View syllabus
          </Link>
        </div>
      </section>

      <section className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Fact icon={Users} label="Eligibility" value={exam.eligibility} />
        <Fact icon={ShieldCheck} label="Age Limit" value={exam.ageLimit} />
        <Fact icon={Calendar} label="Frequency" value={exam.frequency} />
        <Fact icon={IndianRupee} label="Fee" value={exam.applicationFee} />
      </section>

      <section className="grid md:grid-cols-3 gap-3">
        {(["pyqs","mocks","current-affairs"] as ExamSection[]).map((id) => {
          const meta = EXAM_SECTIONS.find((s) => s.id === id)!;
          return (
            <Link key={id} to="/exam-hub/$examId" params={{ examId: exam.id }} search={{ section: id }}
                  className="rounded-2xl border border-border/60 bg-card p-4 hover:border-primary/40 transition">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                <meta.icon className="size-3.5 text-primary" />{meta.label}
              </div>
              <div className="mt-2 text-sm text-foreground font-medium">Jump in →</div>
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
      <Card icon={ClipboardList} title="Exam Pattern"><p className="text-sm leading-relaxed">{exam.pattern}</p></Card>
      <Card icon={GraduationCap} title="Selection"><p className="text-sm leading-relaxed">{exam.selection}</p></Card>
      <Card icon={Calendar} title="Important Dates"><p className="text-sm leading-relaxed">{exam.importantDates}</p></Card>
      <Card icon={Target} title="Preparation Strategy" className="lg:col-span-2">
        <ol className="grid md:grid-cols-2 gap-3 text-sm">
          {exam.strategy.map((s, i) => (
            <li key={s} className="flex gap-3 rounded-2xl border border-border p-4 bg-muted/30">
              <span className="size-7 rounded-full bg-primary text-primary-foreground text-xs font-bold grid place-items-center shrink-0">{i + 1}</span>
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
    <div className="grid md:grid-cols-2 gap-4">
      <Fact icon={Users} label="Qualifications" value={exam.eligibility} />
      <Fact icon={ShieldCheck} label="Age Criteria" value={exam.ageLimit} />
      <Fact icon={Calendar} label="Frequency" value={exam.frequency} />
      <Fact icon={IndianRupee} label="Application Fee" value={exam.applicationFee} />
    </div>
  );
}

function SyllabusSection({ exam }: { exam: ExamInfo }) {
  return (
    <Card icon={ListChecks} title="Syllabus Outline">
      <ul className="space-y-3 text-sm">
        {exam.syllabusOutline.map((s) => (
          <li key={s} className="flex items-start justify-between gap-3 rounded-xl border border-border/70 bg-card p-3">
            <div className="flex gap-2 min-w-0">
              <span className="mt-2 size-1.5 rounded-full bg-primary shrink-0" />
              <span className="leading-relaxed">{s}</span>
            </div>
            <Link to="/classroom" className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
              Open in Classroom <ArrowRight className="size-3" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ExternalSection({ title, desc, to, cta, icon: Icon }: { title: string; desc: string; to: string; cta: string; icon: any }) {
  return (
    <div className="rounded-3xl border border-border/70 bg-card p-8 text-center">
      <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
        <Icon className="w-5 h-5" />
      </div>
      <h2 className="mt-4 font-heading text-xl font-bold">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground max-w-md mx-auto">{desc}</p>
      <Link to={to} className="mt-5 inline-flex items-center gap-1.5 h-11 px-5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:brightness-110 transition">
        <Sparkles className="size-4" />{cta}
      </Link>
    </div>
  );
}

/* ────────── primitives ────────── */

function Fact({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-card border border-border/70 p-4">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
        <Icon className="size-3.5" />{label}
      </div>
      <div className="mt-2 text-sm text-foreground leading-snug">{value}</div>
    </div>
  );
}

function Card({ icon: Icon, title, children, className = "" }: { icon: typeof Users; title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-3xl bg-card border border-border/70 p-6 ${className}`}>
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
        <Icon className="size-3.5 text-primary" />{title}
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}
