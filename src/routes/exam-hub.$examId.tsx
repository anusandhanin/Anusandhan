import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter as Footer } from "@/components/site/footer";
import { findExam } from "@/lib/exam-catalog";
import { ArrowRight, Calendar, ClipboardList, GraduationCap, IndianRupee, ListChecks, ShieldCheck, Sparkles, Target, Users } from "lucide-react";

export const Route = createFileRoute("/exam-hub/$examId")({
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
        <Link to="/exam-hub" className="mt-6 inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[oklch(0.48_0.20_268)] text-white text-sm font-semibold">Back to Exam Hub <ArrowRight className="size-4" /></Link>
      </div>
      <Footer />
    </div>
  ),
  errorComponent: ({ error }) => (
    <div className="min-h-dvh grid place-items-center px-6"><p className="text-muted-foreground">{error.message}</p></div>
  ),
  component: ExamDetail,
});

function ExamDetail() {
  const { exam } = Route.useLoaderData();
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden">
          <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_60%_at_20%_10%,oklch(0.95_0.05_235/0.9),transparent_60%),radial-gradient(50%_50%_at_90%_20%,oklch(0.92_0.09_300/0.55),transparent_60%)]" />
          <div className="max-w-7xl mx-auto px-6 lg:px-10 pt-14 pb-10">
            <Link to="/exam-hub" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground">← Back to Exam Hub</Link>
            <div className="mt-4 flex items-start justify-between gap-6 flex-wrap">
              <div className="max-w-3xl">
                <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{exam.authority}</div>
                <h1 className="mt-2 font-heading text-4xl sm:text-5xl font-bold tracking-tight">{exam.name}</h1>
                <p className="mt-2 text-lg text-muted-foreground">{exam.fullName}</p>
                <p className="mt-4 text-foreground max-w-2xl">{exam.tagline}</p>
              </div>
              <Link
                to="/classroom"
                className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[oklch(0.48_0.20_268)] text-white text-sm font-semibold shadow-brand hover:brightness-110 transition"
              >
                Start Preparing <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-6 lg:px-10 py-8">
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Fact icon={Users} label="Eligibility" value={exam.eligibility} />
            <Fact icon={ShieldCheck} label="Age Limit" value={exam.ageLimit} />
            <Fact icon={Calendar} label="Frequency" value={exam.frequency} />
            <Fact icon={IndianRupee} label="Application Fee" value={exam.applicationFee} />
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-6 lg:px-10 py-8 grid lg:grid-cols-2 gap-6">
          <Card icon={ClipboardList} title="Exam Pattern">
            <p className="text-sm text-foreground leading-relaxed">{exam.pattern}</p>
          </Card>
          <Card icon={GraduationCap} title="Selection">
            <p className="text-sm text-foreground leading-relaxed">{exam.selection}</p>
          </Card>
          <Card icon={ListChecks} title="Syllabus Outline">
            <ul className="space-y-2 text-sm text-foreground">
              {exam.syllabusOutline.map((s: string) => (
                <li key={s} className="flex gap-2"><span className="mt-2 size-1.5 rounded-full bg-[oklch(0.48_0.20_268)] shrink-0" /><span>{s}</span></li>
              ))}
            </ul>
          </Card>
          <Card icon={Calendar} title="Important Dates">
            <p className="text-sm text-foreground leading-relaxed">{exam.importantDates}</p>
          </Card>
          <Card icon={Target} title="Preparation Strategy" className="lg:col-span-2">
            <ol className="grid md:grid-cols-2 gap-3 text-sm text-foreground">
              {exam.strategy.map((s: string, i: number) => (
                <li key={s} className="flex gap-3 rounded-2xl border border-border p-4 bg-muted/30">
                  <span className="size-7 rounded-full bg-[oklch(0.48_0.20_268)] text-white text-xs font-bold grid place-items-center shrink-0">{i + 1}</span>
                  <span className="leading-relaxed">{s}</span>
                </li>
              ))}
            </ol>
          </Card>
        </section>

        <section className="max-w-7xl mx-auto px-6 lg:px-10 py-8 grid md:grid-cols-3 gap-4">
          {["Cutoff Trends", "AI Readiness Score", "Notifications"].map((t) => (
            <div key={t} className="rounded-3xl border border-dashed border-border bg-muted/30 p-6 text-center">
              <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{t}</div>
              <div className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[oklch(0.48_0.20_268)]"><Sparkles className="size-3.5" /> Coming soon</div>
            </div>
          ))}
        </section>

        <section className="max-w-5xl mx-auto px-6 lg:px-10 py-16">
          <div className="rounded-[2rem] bg-gradient-to-br from-[oklch(0.55_0.19_240)] to-[oklch(0.55_0.22_300)] text-white p-10 text-center shadow-brand">
            <h2 className="font-heading text-3xl sm:text-4xl font-bold">Ready to start preparing for {exam.name}?</h2>
            <p className="mt-3 text-white/85">Open your Classroom and let Anusandhan build the plan.</p>
            <Link to="/classroom" className="mt-6 inline-flex items-center gap-2 h-12 px-6 rounded-full bg-white text-[oklch(0.48_0.20_268)] font-semibold hover:scale-[1.02] transition">
              Start Preparing <ArrowRight className="size-4" />
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

function Fact({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white border border-border shadow-soft p-4">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
        <Icon className="size-3.5" />{label}
      </div>
      <div className="mt-2 text-sm text-foreground leading-snug">{value}</div>
    </div>
  );
}

function Card({ icon: Icon, title, children, className = "" }: { icon: typeof Users; title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-3xl bg-white border border-border shadow-soft p-6 ${className}`}>
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
        <Icon className="size-3.5 text-[oklch(0.48_0.20_268)]" />{title}
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}
