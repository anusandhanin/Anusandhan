// Exam Studio — exam detail route.
// Tabs: Overview · Syllabus · Pattern · Strategy · Resources
// The "Set as my exam" button upserts user_exam_selection and every AI
// feature across the app then adapts to this exam automatically.

import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowLeft, CheckCircle2, ExternalLink, Sparkles, ListTree, Target, Compass,
  Rocket, Calendar, FileText, BarChart3, Newspaper, Loader2,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageShell, Section, PrimaryActionLink } from "@/components/ui/page-primitives";
import { SkeletonHero, SkeletonList } from "@/components/ui/skeletons/premium";
import {
  useExamBySlug, useExamSyllabus, useSelectedExam, useSetSelectedExam,
  type ExamRow, type SyllabusSubject,
} from "@/lib/exam-context";
import { PreparationCard } from "@/components/exam/preparation-card";
import { DesktopExamWorkspace } from "@/components/exam-hub/desktop-exam-workspace";

export const Route = createFileRoute("/_authenticated/exam-studio/$exam")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.exam.replace(/-/g, " ").toUpperCase()} — Exam Studio` },
    ],
  }),
  component: ExamDetail,
  notFoundComponent: () => (
    <AppShell>
      <PageShell>
        <div className="text-center py-20">
          <h1 className="font-heading text-2xl font-bold">Exam not found</h1>
          <Link to="/exam-studio" className="text-sm text-primary mt-4 inline-block">Back to Exam Studio</Link>
        </div>
      </PageShell>
    </AppShell>
  ),
  errorComponent: ({ error }) => (
    <AppShell>
      <PageShell>
        <div role="alert" className="text-sm text-destructive">{error.message}</div>
      </PageShell>
    </AppShell>
  ),
});

type Tab = "overview" | "syllabus" | "pattern" | "strategy" | "resources";

function ExamDetail() {
  const { exam: slug } = Route.useParams();
  const router = useRouter();
  const { data: exam, isLoading } = useExamBySlug(slug);
  const { data: syllabus = [] } = useExamSyllabus(exam?.id);
  const { exam: currentSelection } = useSelectedExam();
  const { set } = useSetSelectedExam();
  const [tab, setTab] = useState<Tab>("overview");

  if (isLoading) {
    return (
      <AppShell>
        <PageShell>
          <div className="space-y-4" aria-busy="true" aria-live="polite">
            <SkeletonHero />
            <SkeletonList rows={4} />
          </div>
        </PageShell>
      </AppShell>
    );
  }
  if (!exam) {
    router.navigate({ to: "/exam-studio" });
    return null;
  }

  const isSelected = currentSelection?.id === exam.id;
  const overview = exam.overview as { summary?: string; mode?: string; sessions?: string; languages?: string[] };
  const eligibility = exam.eligibility as { qualification?: string; age?: string; attempts?: string };
  const strategy = exam.strategy as { focus?: string; daily_hours?: string };

  const tabs: { id: Tab; label: string; Icon: typeof Compass }[] = [
    { id: "overview",  label: "Overview",  Icon: Compass },
    { id: "syllabus",  label: "Syllabus",  Icon: ListTree },
    { id: "pattern",   label: "Pattern",   Icon: Target },
    { id: "strategy",  label: "Strategy",  Icon: Rocket },
    { id: "resources", label: "Resources", Icon: FileText },
  ];

  return (
    <AppShell>
      {/* ── Desktop (lg+) — modular exam workspace ── */}
      <div className="hidden lg:block">
        <DesktopExamWorkspace
          exam={exam}
          syllabus={syllabus}
          isSelected={isSelected}
          onSelect={() => set.mutate(exam.id)}
          isPending={set.isPending}
        />
      </div>

      {/* ── Mobile / tablet (<lg) — original tabbed layout, preserved ── */}
      <div className="lg:hidden">
      <PageShell className="max-w-5xl">
        {/* Back link */}
        <Link
          to="/exam-studio"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground -mb-2"
        >
          <ArrowLeft className="size-3.5" aria-hidden /> Exam Studio
        </Link>

        {/* Header */}
        <header className="rounded-3xl border border-border/70 bg-gradient-to-br from-primary/5 via-card to-accent/20 p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-widest font-bold text-primary inline-flex items-center gap-1.5">
                <Sparkles className="size-3.5" aria-hidden /> Exam
              </div>
              <h1 className="mt-1 font-heading text-2xl sm:text-3xl font-extrabold text-foreground text-balance">
                {exam.name}
              </h1>
              {exam.authority && (
                <p className="text-sm text-muted-foreground mt-1">{exam.authority}</p>
              )}
              {overview.summary && (
                <p className="text-sm text-foreground/80 mt-3 text-balance max-w-2xl leading-relaxed">
                  {overview.summary}
                </p>
              )}
            </div>
            <div className="flex flex-col items-end gap-2 shrink-0">
              {isSelected ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5">
                  <CheckCircle2 className="size-3.5" aria-hidden /> Your exam
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => set.mutate(exam.id)}
                  disabled={set.isPending}
                  className="inline-flex items-center gap-2 rounded-full bg-primary text-primary-foreground text-sm font-semibold px-4 py-2 hover:opacity-90 disabled:opacity-60 motion-safe:transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {set.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
                  Set as my exam
                </button>
              )}
              {exam.official_url && (
                <a
                  href={exam.official_url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  Official site <ExternalLink className="size-3" aria-hidden />
                </a>
              )}
            </div>
          </div>
        </header>
        {isSelected && <PreparationCard />}


        {/* Tabs */}
        <nav aria-label="Sections" className="flex flex-wrap gap-1 border-b border-border/60">
          {tabs.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={
                  "inline-flex items-center gap-1.5 px-3 py-2 text-sm border-b-2 -mb-px motion-safe:transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
                  (active
                    ? "border-primary text-foreground font-semibold"
                    : "border-transparent text-muted-foreground hover:text-foreground")
                }
                aria-selected={active}
                role="tab"
              >
                <Icon className="size-3.5" aria-hidden /> {label}
              </button>
            );
          })}
        </nav>

        {/* Panel */}
        {tab === "overview" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <InfoCard title="Mode"          value={overview.mode ?? "—"} />
            <InfoCard title="Sessions"      value={overview.sessions ?? "—"} />
            <InfoCard title="Qualification" value={eligibility.qualification ?? "—"} />
            <InfoCard title="Age limit"     value={eligibility.age ?? "—"} />
            <InfoCard title="Attempts"      value={eligibility.attempts ?? "—"} />
            <InfoCard title="Languages"     value={(overview.languages ?? []).join(", ") || "—"} />
          </div>
        )}

        {tab === "syllabus" && <SyllabusView syllabus={syllabus} />}

        {tab === "pattern" && <PatternView exam={exam} />}

        {tab === "strategy" && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-border/60 bg-card p-4">
              <div className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground">Focus</div>
              <p className="mt-2 text-sm text-foreground leading-relaxed">{strategy.focus ?? "Add your own strategy after selecting this exam."}</p>
            </div>
            {strategy.daily_hours && (
              <InfoCard title="Recommended daily study" value={`${strategy.daily_hours} hours`} />
            )}
            <div className="pt-2">
              <PrimaryActionLink to="/dashboard" icon={<Rocket className="size-4" aria-hidden />}>
                Open today's mission
              </PrimaryActionLink>
            </div>
          </div>
        )}

        {tab === "resources" && <ResourcesPlaceholder />}
      </PageShell>
      </div>
    </AppShell>
  );
}

/* ────────────────────────────── sub-components ────────────────────────────── */

function InfoCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4">
      <div className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground">{title}</div>
      <div className="mt-1.5 text-sm font-medium text-foreground">{value}</div>
    </div>
  );
}

function SyllabusView({ syllabus }: { syllabus: SyllabusSubject[] }) {
  if (!syllabus.length) {
    return (
      <div className="rounded-2xl border border-dashed border-border/60 p-6 text-sm text-muted-foreground text-center">
        Syllabus tree is being curated for this exam.
      </div>
    );
  }
  return (
    <ul className="space-y-3">
      {syllabus.map((s) => (
        <li key={s.id}>
          <details className="rounded-2xl border border-border/60 bg-card overflow-hidden group" open>
            <summary className="cursor-pointer list-none px-4 py-3 flex items-center justify-between gap-3 hover:bg-accent/30 motion-safe:transition-colors">
              <div className="min-w-0">
                <div className="font-heading font-semibold text-foreground">{s.name}</div>
                {s.weightage != null && (
                  <div className="text-[11px] text-muted-foreground">~{s.weightage}% weightage</div>
                )}
              </div>
              <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                {s.chapters.length} chapter{s.chapters.length === 1 ? "" : "s"}
              </span>
            </summary>
            <ol className="divide-y divide-border/60 border-t border-border/60">
              {s.chapters.map((c) => (
                <li key={c.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                  <span className="text-sm text-foreground min-w-0 truncate">{c.name}</span>
                  <span className="text-[11px] text-muted-foreground shrink-0 tabular-nums">
                    {c.weightage != null ? `${c.weightage}%` : c.importance != null ? `★ ${c.importance}` : ""}
                  </span>
                </li>
              ))}
            </ol>
          </details>
        </li>
      ))}
    </ul>
  );
}

function PatternView({ exam }: { exam: ExamRow }) {
  const p = exam.pattern as {
    papers?: Array<{ name?: string; questions?: unknown; marks?: unknown; duration_minutes?: unknown; sections?: unknown[]; note?: string }>;
    marking?: { correct?: unknown; incorrect?: unknown; unattempted?: unknown };
    medium?: string;
  };
  const papers = p.papers ?? [];
  const marking = p.marking ?? {};
  return (
    <div className="space-y-4">
      {papers.map((paper, i) => (
        <div key={i} className="rounded-2xl border border-border/60 bg-card p-4">
          <div className="font-heading font-semibold text-foreground">{paper.name ?? `Paper ${i + 1}`}</div>
          <div className="mt-2 grid grid-cols-3 gap-3 text-sm">
            <Metric label="Questions" value={String(paper.questions ?? "—")} />
            <Metric label="Marks"     value={String(paper.marks ?? "—")} />
            <Metric label="Duration"  value={paper.duration_minutes != null ? `${paper.duration_minutes} min` : "—"} />
          </div>
          {Array.isArray(paper.sections) && paper.sections.length > 0 && (
            <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
              {paper.sections.map((s, idx) => <li key={idx}>• {String(s)}</li>)}
            </ul>
          )}
          {paper.note && <p className="mt-2 text-xs text-muted-foreground">{paper.note}</p>}
        </div>
      ))}
      <div className="rounded-2xl border border-border/60 bg-card p-4">
        <div className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground mb-2">Marking scheme</div>
        <div className="grid grid-cols-3 gap-3 text-sm">
          <Metric label="Correct"     value={marking.correct != null ? `+${marking.correct}` : "—"} />
          <Metric label="Incorrect"   value={marking.incorrect != null ? String(marking.incorrect) : "—"} />
          <Metric label="Unattempted" value={marking.unattempted != null ? String(marking.unattempted) : "0"} />
        </div>
        {p.medium && <p className="text-xs text-muted-foreground mt-2">Medium: {p.medium}</p>}
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-0.5 font-heading text-lg font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function ResourcesPlaceholder() {
  const items = [
    { Icon: Calendar,   label: "Latest notification & dates" },
    { Icon: FileText,   label: "Previous year papers" },
    { Icon: BarChart3,  label: "Cut-off & vacancy analysis" },
    { Icon: Newspaper,  label: "Exam-relevant current affairs" },
  ];
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {items.map(({ Icon, label }) => (
        <div key={label} className="rounded-2xl border border-dashed border-border/60 bg-card/50 p-4 flex items-center gap-3">
          <Icon className="size-4 text-muted-foreground" aria-hidden />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-foreground truncate">{label}</div>
            <div className="text-[11px] text-muted-foreground">Coming soon</div>
          </div>
        </div>
      ))}
    </div>
  );
}
