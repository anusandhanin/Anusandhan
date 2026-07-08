import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { BookOpen, Sparkles, PenLine, Target, Repeat, Library, ArrowRight, FileText, Network, Image as ImageIcon, MessageSquare, Wand2, GraduationCap, BarChart3, Layers, Brain, Bookmark, NotebookPen } from "lucide-react";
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
  component: Classroom,
});

type Tool = { to: string; label: string; icon: typeof BookOpen };
type Stage = { id: string; label: string; icon: typeof BookOpen; color: string; description: string; tools: Tool[] };

const STAGES: Stage[] = [
  {
    id: "learn", label: "Learn", icon: BookOpen, color: "oklch(0.55 0.19 240)",
    description: "Turn any chapter into beautiful learning material.",
    tools: [
      { to: "/ai/notes", label: "AI Notes", icon: FileText },
      { to: "/ai/mind-maps", label: "Mind Maps", icon: Network },
      { to: "/ai/infographics", label: "Infographics", icon: ImageIcon },
    ],
  },
  {
    id: "understand", label: "Understand", icon: Sparkles, color: "oklch(0.48 0.20 268)",
    description: "Talk to Raman until every idea clicks.",
    tools: [
      { to: "/mentor", label: "Raman", icon: MessageSquare },
      { to: "/ai/nova", label: "Raman Tutor", icon: Sparkles },
    ],
  },
  {
    id: "practice", label: "Practice", icon: PenLine, color: "oklch(0.55 0.20 275)",
    description: "Unlimited questions, instant doubt-solving.",
    tools: [
      { to: "/ai/quiz-studio", label: "Quiz Studio", icon: Wand2 },
      { to: "/ai/doubt-solver", label: "Doubt Solver", icon: MessageSquare },
    ],
  },
  {
    id: "master", label: "Master", icon: Target, color: "oklch(0.55 0.22 290)",
    description: "Simulate the real exam. See where you stand.",
    tools: [
      { to: "/ai/mock-tests", label: "Mock Studio", icon: GraduationCap },
      { to: "/performance", label: "Performance", icon: BarChart3 },
    ],
  },
  {
    id: "revise", label: "Revise", icon: Repeat, color: "oklch(0.55 0.22 300)",
    description: "Spaced repetition that keeps every chapter fresh.",
    tools: [
      { to: "/ai/flashcards-studio", label: "Flashcards Studio", icon: Layers },
      { to: "/ai/smart-flashcards", label: "Smart Cards", icon: Brain },
    ],
  },
  {
    id: "resources", label: "Resources", icon: Library, color: "oklch(0.60 0.22 320)",
    description: "Your library. Your bookmarks. Your notes.",
    tools: [
      { to: "/library", label: "Library", icon: Library },
      { to: "/bookmarks", label: "Bookmarks", icon: Bookmark },
      { to: "/notes", label: "Notes", icon: NotebookPen },
    ],
  },
];

function Classroom() {
  const { user } = useAuth();
  const signedIn = !!user;
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader />
      <main>
        <section className="max-w-7xl mx-auto px-6 lg:px-10 pt-14 pb-8 text-center">
          <div className="inline-block text-xs font-bold uppercase tracking-widest text-muted-foreground">Classroom</div>
          <h1 className="mt-3 font-heading text-5xl sm:text-6xl font-bold tracking-tight">
            {signedIn ? "Where would you like to study today?" : "One place to actually learn."}
          </h1>
          <p className="mt-5 text-lg text-muted-foreground max-w-2xl mx-auto">
            {signedIn
              ? "Every stage of learning — from your first read to exam-day confidence — one calm workspace."
              : "Classroom brings every stage of studying into a single calm workspace. Sign in to start."}
          </p>
          {!signedIn && (
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/auth" className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[oklch(0.48_0.20_268)] text-white text-sm font-semibold shadow-brand hover:brightness-110 transition">
                Start Learning Free <ArrowRight className="size-4" />
              </Link>
            </div>
          )}
        </section>

        <section className="max-w-7xl mx-auto px-6 lg:px-10 py-10">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {STAGES.map((s, i) => (
              <div key={s.id} className="rounded-3xl bg-white border border-border shadow-soft p-6 animate-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
                <div className="flex items-center gap-3">
                  <div className="size-11 rounded-2xl grid place-items-center" style={{ background: `color-mix(in oklch, ${s.color} 12%, white)` }}>
                    <s.icon className="size-5" style={{ color: s.color }} />
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Stage {i + 1}</div>
                    <div className="font-heading text-xl font-bold">{s.label}</div>
                  </div>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{s.description}</p>
                <ul className="mt-5 space-y-1.5">
                  {s.tools.map((t) => (
                    <li key={t.to}>
                      <a
                        href={signedIn ? t.to : "/auth"}
                        className="group flex items-center justify-between rounded-xl px-3 py-2.5 hover:bg-muted transition"
                      >
                        <span className="flex items-center gap-2.5 text-sm font-medium text-foreground">
                          <t.icon className="size-4 text-muted-foreground group-hover:text-foreground" />
                          {t.label}
                        </span>
                        <ArrowRight className="size-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
