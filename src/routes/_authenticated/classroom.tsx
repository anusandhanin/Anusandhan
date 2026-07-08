import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/site/app-shell";
import { PageShell, PageHeader } from "@/components/ui/page-primitives";
import { BookOpen, Sparkles, PenLine, Target, Repeat, Library, ArrowRight, FileText, Network, Image as ImageIcon, MessageSquare, Wand2, GraduationCap, BarChart3, Layers, Brain, Bookmark, NotebookPen } from "lucide-react";

export const Route = createFileRoute("/_authenticated/classroom")({
  head: () => ({
    meta: [
      { title: "Classroom — Anusandhan" },
      { name: "description", content: "Every stage of learning, in one workspace." },
    ],
  }),
  component: ClassroomWorkspace,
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

function ClassroomWorkspace() {
  return (
    <AppShell>
      <PageShell>
        <PageHeader
          eyebrow="Classroom"
          title="Where would you like to study today?"
          description="One workspace for every stage of learning — from your first read to exam-day confidence."
        />
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 mt-6">
          {STAGES.map((s, i) => (
            <div key={s.id} className="rounded-3xl bg-card border border-border shadow-soft p-6 animate-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
              <div className="flex items-center gap-3">
                <div className="size-11 rounded-2xl grid place-items-center" style={{ background: `color-mix(in oklch, ${s.color} 12%, var(--card))` }}>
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
                    <Link
                      to={t.to}
                      className="group flex items-center justify-between rounded-xl px-3 py-2.5 hover:bg-muted transition"
                    >
                      <span className="flex items-center gap-2.5 text-sm font-medium text-foreground">
                        <t.icon className="size-4 text-muted-foreground group-hover:text-foreground" />
                        {t.label}
                      </span>
                      <ArrowRight className="size-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </PageShell>
    </AppShell>
  );
}
