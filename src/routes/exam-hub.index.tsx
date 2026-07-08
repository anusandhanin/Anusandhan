import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter as Footer } from "@/components/site/footer";
import { EXAM_CATEGORIES, EXAMS, type ExamInfo, type ExamCategory } from "@/lib/exam-catalog";
import { Calendar, ArrowRight, Target, Compass } from "lucide-react";

export const Route = createFileRoute("/exam-hub/")({
  head: () => ({
    meta: [
      { title: "Exam Hub — Anusandhan" },
      { name: "description", content: "Explore every major exam. Understand the pattern, plan your prep, and start preparing." },
      { property: "og:title", content: "Exam Hub — Anusandhan" },
      { property: "og:description", content: "The intelligence center for every major exam." },
    ],
  }),
  component: ExamHubLanding,
});

function byCategory(cat: ExamCategory) {
  return EXAMS.filter((e) => e.category === cat);
}

function ExamHubLanding() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader />
      <main>
        <section className="max-w-7xl mx-auto px-6 lg:px-10 pt-16 pb-10 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/80 backdrop-blur border border-white/60 px-3 py-1 text-xs font-semibold text-[oklch(0.48_0.20_268)] shadow-soft">
            <Compass className="size-3.5" /> Exam Intelligence Center
          </div>
          <h1 className="mt-4 font-heading text-5xl sm:text-6xl font-bold tracking-tight">Every exam. One clear path.</h1>
          <p className="mt-5 text-lg text-muted-foreground max-w-2xl mx-auto">
            Understand the pattern, know the syllabus, plan your prep — and start with a single click.
          </p>
        </section>

        <ExamRow title="My Exams" subtitle="Exams you're preparing for" items={[]} emptyLabel="Sign in to save exams you care about." />
        <ExamRow title="Upcoming Exams" subtitle="Dates around the corner" items={EXAMS.slice(0, 3)} />
        <ExamRow title="Trending Exams" subtitle="What students are exploring right now" items={EXAMS.slice(0, 3)} />

        <section className="max-w-7xl mx-auto px-6 lg:px-10 py-6">
          <div className="mb-4">
            <h2 className="font-heading text-2xl font-bold">Latest Notifications</h2>
            <p className="text-sm text-muted-foreground">Official updates as they drop</p>
          </div>
          <div className="rounded-3xl border border-dashed border-border bg-muted/40 p-8 text-center text-sm text-muted-foreground">
            Notification feed rolling out soon.
          </div>
        </section>

        <ExamRow title="Featured Exams" subtitle="Deep guides curated for serious aspirants" items={EXAMS.slice(0, 6)} />

        <section className="max-w-7xl mx-auto px-6 lg:px-10 pt-10 pb-2">
          <h2 className="font-heading text-2xl font-bold">Browse by Category</h2>
          <p className="text-sm text-muted-foreground">Central · State · University · Professional</p>
        </section>

        {EXAM_CATEGORIES.map((cat) => {
          const items = byCategory(cat.id);
          return (
            <section key={cat.id} className="max-w-7xl mx-auto px-6 lg:px-10 py-6">
              <div className="mb-4">
                <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{cat.label}</div>
                <h3 className="mt-1 font-heading text-xl font-bold">{cat.description}</h3>
              </div>
              {items.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-border bg-muted/40 p-8 text-center text-sm text-muted-foreground">Coming soon.</div>
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {items.map((e) => <ExamCard key={e.id} exam={e} />)}
                </div>
              )}
            </section>
          );
        })}
      </main>
      <Footer />
    </div>
  );
}

function ExamRow({ title, subtitle, items, emptyLabel }: { title: string; subtitle: string; items: ExamInfo[]; emptyLabel?: string }) {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-6">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-heading text-2xl font-bold">{title}</h2>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-muted/40 p-8 text-center text-sm text-muted-foreground">
          {emptyLabel ?? "Nothing here yet."}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((e) => <ExamCard key={e.id} exam={e} />)}
        </div>
      )}
    </section>
  );
}

function ExamCard({ exam: e }: { exam: ExamInfo }) {
  return (
    <Link
      to="/exam-hub/$examId"
      params={{ examId: e.id }}
      className="group rounded-3xl bg-white border border-border shadow-soft p-6 hover:shadow-brand hover:-translate-y-0.5 transition"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-heading text-xl font-bold text-foreground">{e.name}</div>
          <div className="text-xs text-muted-foreground mt-1">{e.fullName}</div>
        </div>
        <div className="size-10 rounded-2xl bg-[oklch(0.97_0.03_270)] grid place-items-center group-hover:bg-[oklch(0.94_0.05_270)] transition">
          <Target className="size-4 text-[oklch(0.48_0.20_268)]" />
        </div>
      </div>
      <p className="mt-4 text-sm text-foreground leading-relaxed">{e.tagline}</p>
      <div className="mt-5 pt-4 border-t border-border flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 text-muted-foreground"><Calendar className="size-3.5" />{e.frequency}</span>
        <span className="inline-flex items-center gap-1 text-[oklch(0.48_0.20_268)] font-semibold">Explore <ArrowRight className="size-3.5" /></span>
      </div>
    </Link>
  );
}
