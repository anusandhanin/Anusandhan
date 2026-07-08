import { Link } from "@tanstack/react-router";
import { ArrowRight, Target, Calendar, TrendingUp } from "lucide-react";
import { EXAMS } from "@/lib/exam-catalog";

export function ExamHubPreview() {
  const featured = EXAMS.slice(0, 6);
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-24">
      <div className="text-center max-w-2xl mx-auto">
        <div className="inline-block text-xs font-bold uppercase tracking-widest text-muted-foreground">Exam Hub</div>
        <h2 className="mt-3 font-heading text-4xl sm:text-5xl font-bold tracking-tight">Every exam. One clear path.</h2>
        <p className="mt-4 text-lg text-muted-foreground">Know the pattern. Plan the prep. Start the same day.</p>
      </div>
      <div className="mt-10 grid md:grid-cols-3 gap-4">
        {[
          { icon: Target, label: "Trending", copy: "What thousands of students are preparing for right now." },
          { icon: Calendar, label: "Upcoming", copy: "Exams with notifications and dates around the corner." },
          { icon: TrendingUp, label: "Featured", copy: "Deep guides curated for serious aspirants." },
        ].map((c) => (
          <div key={c.label} className="rounded-3xl border border-border bg-white/70 backdrop-blur p-5 shadow-soft">
            <div className="size-9 rounded-2xl grid place-items-center bg-[oklch(0.97_0.03_270)] text-[oklch(0.48_0.20_268)]"><c.icon className="size-4" /></div>
            <div className="mt-3 font-heading text-lg font-bold">{c.label}</div>
            <p className="text-xs text-muted-foreground mt-1">{c.copy}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {featured.map((e) => (
          <Link key={e.id} to="/exam-hub/$examId" params={{ examId: e.id }} className="rounded-3xl bg-white border border-border shadow-soft p-6 hover:shadow-brand hover:-translate-y-0.5 transition">
            <div className="font-heading text-xl font-bold">{e.name}</div>
            <div className="text-xs text-muted-foreground mt-1">{e.fullName}</div>
            <p className="mt-3 text-sm text-foreground leading-relaxed">{e.tagline}</p>
          </Link>
        ))}
      </div>
      <div className="mt-10 text-center">
        <Link to="/exam-hub" className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[oklch(0.48_0.20_268)] text-white text-sm font-semibold shadow-brand hover:brightness-110 transition">
          Browse all exams <ArrowRight className="size-4" />
        </Link>
      </div>
    </section>
  );
}
