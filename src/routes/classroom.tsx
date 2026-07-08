import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/header";
import { Footer } from "@/components/site/footer";
import { BookOpen, Sparkles, PenLine, Target, Repeat, Library, ArrowRight } from "lucide-react";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/classroom")({
  head: () => ({
    meta: [
      { title: "Classroom — Anusandhan" },
      { name: "description", content: "Learn, understand, practice, master and revise — one connected workspace for every stage of studying." },
      { property: "og:title", content: "Classroom — Anusandhan" },
      { property: "og:description", content: "Every stage of learning, in one calm workspace." },
    ],
  }),
  component: ClassroomLanding,
});

const STAGES = [
  { id: "learn", label: "Learn", icon: BookOpen, color: "oklch(0.55 0.19 240)", copy: "Notes, mind maps and infographics from any chapter.", tools: ["AI Notes", "Mind Maps", "Infographics"] },
  { id: "understand", label: "Understand", icon: Sparkles, color: "oklch(0.48 0.20 268)", copy: "Talk to Raman until every idea clicks.", tools: ["Raman"] },
  { id: "practice", label: "Practice", icon: PenLine, color: "oklch(0.55 0.20 275)", copy: "Unlimited AI-generated questions and instant doubt-solving.", tools: ["Quiz Studio", "Doubt Solver"] },
  { id: "master", label: "Master", icon: Target, color: "oklch(0.55 0.22 290)", copy: "Mock tests, performance analytics and readiness score.", tools: ["Mock Studio", "Performance"] },
  { id: "revise", label: "Revise", icon: Repeat, color: "oklch(0.55 0.22 300)", copy: "Spaced repetition that keeps every chapter fresh.", tools: ["Flashcards"] },
  { id: "resources", label: "Resources", icon: Library, color: "oklch(0.60 0.22 320)", copy: "Your library of notes, bookmarks and downloads.", tools: ["Library", "Bookmarks", "Downloads"] },
];

function ClassroomLanding() {
  const { user } = useAuth();
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader />
      <main>
        <section className="max-w-7xl mx-auto px-6 lg:px-10 pt-16 pb-8 text-center">
          <div className="inline-block text-xs font-bold uppercase tracking-widest text-muted-foreground">Classroom</div>
          <h1 className="mt-3 font-heading text-5xl sm:text-6xl font-bold tracking-tight">One place to actually learn.</h1>
          <p className="mt-5 text-lg text-muted-foreground max-w-2xl mx-auto">
            Classroom brings every stage of studying — from your first read to exam-day confidence — into a single calm workspace.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              to={user ? "/_authenticated/classroom" : "/auth"}
              className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[oklch(0.48_0.20_268)] text-white text-sm font-semibold shadow-brand hover:brightness-110 transition"
            >
              {user ? "Open Classroom" : "Start Learning Free"} <ArrowRight className="size-4" />
            </Link>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-6 lg:px-10 py-16">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {STAGES.map((s, i) => (
              <div key={s.id} className="rounded-3xl bg-white border border-border shadow-soft p-6 animate-fade-up" style={{ animationDelay: `${i * 70}ms` }}>
                <div className="flex items-center gap-3">
                  <div className="size-11 rounded-2xl grid place-items-center" style={{ background: `color-mix(in oklch, ${s.color} 12%, white)` }}>
                    <s.icon className="size-5" style={{ color: s.color }} />
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Stage {i + 1}</div>
                    <div className="font-heading text-xl font-bold">{s.label}</div>
                  </div>
                </div>
                <p className="mt-4 text-sm text-muted-foreground leading-relaxed">{s.copy}</p>
                <ul className="mt-4 flex flex-wrap gap-1.5">
                  {s.tools.map((t) => (
                    <li key={t} className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-muted text-foreground">{t}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
