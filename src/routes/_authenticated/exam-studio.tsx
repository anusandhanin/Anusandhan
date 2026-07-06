// Exam Studio — index route.
// Category grid + featured exams. Selection lives on the detail page.

import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Search, GraduationCap, Cpu, Stethoscope, Landmark, MapPin, BookOpen,
  Sparkles, ArrowRight, Compass, CheckCircle2,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageShell, Section } from "@/components/ui/page-primitives";
import {
  useExamCategories, useExams, useSelectedExam, type ExamCategory, type ExamRow,
} from "@/lib/exam-context";

export const Route = createFileRoute("/_authenticated/exam-studio")({
  head: () => ({
    meta: [
      { title: "Exam Studio — Anusandhan" },
      { name: "description", content: "Pick your exam and Anusandhan adapts every AI feature to its syllabus, pattern and strategy." },
    ],
  }),
  component: ExamStudio,
});

const ICON_MAP: Record<string, typeof GraduationCap> = {
  "cpu": Cpu,
  "stethoscope": Stethoscope,
  "landmark": Landmark,
  "map-pin": MapPin,
  "graduation-cap": GraduationCap,
  "book-open": BookOpen,
};

function iconFor(c: ExamCategory) {
  return ICON_MAP[c.icon ?? ""] ?? Compass;
}

function ExamStudio() {
  const { data: categories = [] } = useExamCategories();
  const { data: exams = [] } = useExams();
  const { exam: selected } = useSelectedExam();
  const [query, setQuery] = useState("");

  const filtered = useMemo<ExamRow[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return exams;
    return exams.filter((e) =>
      [e.name, e.short_name ?? "", e.authority ?? "", ...(e.tags ?? [])]
        .some((s) => String(s).toLowerCase().includes(q)),
    );
  }, [exams, query]);

  const featured = filtered.filter((e) => e.featured).slice(0, 6);

  return (
    <AppShell>
      <PageShell className="max-w-5xl">
        {/* Header */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-primary">
            <Sparkles className="size-3.5" aria-hidden /> Exam Studio
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-foreground">
            Pick your exam. Anusandhan does the rest.
          </h1>
          <p className="text-muted-foreground max-w-2xl text-balance">
            Every note, quiz, flashcard, mind map and coaching message will
            adapt to your exam's syllabus, pattern and marking scheme.
          </p>
        </div>

        {/* Currently selected */}
        {selected && (
          <div className="rounded-2xl border border-emerald-200/60 bg-emerald-50/60 dark:border-emerald-800/40 dark:bg-emerald-950/20 p-4 flex items-center gap-3">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="text-[11px] uppercase tracking-widest font-bold text-emerald-700 dark:text-emerald-300">
                Currently preparing for
              </div>
              <div className="text-sm font-semibold text-foreground">
                {selected.name}{selected.authority ? ` · ${selected.authority}` : ""}
              </div>
            </div>
            <Link
              to="/exam-studio/$exam"
              params={{ exam: selected.slug }}
              className="text-xs font-medium text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1"
            >
              Open <ArrowRight className="size-3" aria-hidden />
            </Link>
          </div>
        )}

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search exams — JEE, NEET, UPSC, RAS, CUET…"
            className="w-full h-12 rounded-2xl border border-border/60 bg-card pl-10 pr-4 text-sm placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        {/* Featured */}
        {!query && featured.length > 0 && (
          <Section title="Popular right now">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((e) => <ExamCard key={e.id} exam={e} />)}
            </div>
          </Section>
        )}

        {/* Categories */}
        {!query ? (
          <div className="space-y-6">
            {categories.map((cat) => {
              const list = exams.filter((e) => e.category_id === cat.id);
              if (!list.length) return null;
              const Icon = iconFor(cat);
              return (
                <Section
                  key={cat.id}
                  title={
                    <span className="inline-flex items-center gap-2">
                      <Icon className="size-4 text-muted-foreground" aria-hidden />
                      {cat.name}
                    </span>
                  }
                >
                  {cat.description && (
                    <p className="text-xs text-muted-foreground -mt-2 mb-3">{cat.description}</p>
                  )}
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {list.map((e) => <ExamCard key={e.id} exam={e} compact />)}
                  </div>
                </Section>
              );
            })}
          </div>
        ) : (
          <Section title={`${filtered.length} result${filtered.length === 1 ? "" : "s"}`}>
            {filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No exam matches yet. More exams are being added continuously.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((e) => <ExamCard key={e.id} exam={e} />)}
              </div>
            )}
          </Section>
        )}
      </PageShell>
    </AppShell>
  );
}

function ExamCard({ exam, compact }: { exam: ExamRow; compact?: boolean }) {
  return (
    <Link
      to="/exam-studio/$exam"
      params={{ exam: exam.slug }}
      className="group block rounded-2xl border border-border/60 bg-card p-4 hover:border-primary/60 hover:bg-accent/30 motion-safe:transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-heading font-semibold text-foreground truncate">
            {exam.short_name ?? exam.name}
          </div>
          {exam.authority && (
            <div className="text-[11px] text-muted-foreground truncate">{exam.authority}</div>
          )}
        </div>
        <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground shrink-0 motion-safe:transition-colors" aria-hidden />
      </div>
      {!compact && typeof (exam.overview as { summary?: string })?.summary === "string" && (
        <p className="mt-2 text-xs text-muted-foreground line-clamp-2">
          {(exam.overview as { summary?: string }).summary}
        </p>
      )}
    </Link>
  );
}
