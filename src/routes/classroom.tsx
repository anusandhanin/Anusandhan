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

        {signedIn && (
          <>
            <ClassroomRow title="Continue Learning" subtitle="Pick up right where you left off">
              <ContinueCard title="Thermodynamics — Chapter 3" meta="Notes · 62% read" to="/library" accent="oklch(0.55 0.19 240)" />
              <ContinueCard title="Organic Reactions" meta="Quiz · 4 of 10" to="/ai/quiz-studio" accent="oklch(0.55 0.20 275)" />
              <ContinueCard title="Kinematics Mind Map" meta="Opened yesterday" to="/ai/mind-maps" accent="oklch(0.48 0.20 268)" />
            </ClassroomRow>

            <ClassroomRow title="Today's Mission" subtitle="Small wins, every day">
              <MissionCard label="Read 1 chapter" copy="Physics · Chapter 3" to="/library" />
              <MissionCard label="Practice 20 questions" copy="Mixed · adaptive" to="/ai/quiz-studio" />
              <MissionCard label="Revise 10 flashcards" copy="Due today" to="/ai/flashcards-studio" />
            </ClassroomRow>

            <ClassroomRow title="Your Learning Progress" subtitle="You're moving forward — quietly, consistently">
              <ProgressCard label="Weekly streak" value="6 days" />
              <ProgressCard label="Chapters covered" value="18 / 42" />
              <ProgressCard label="Mastery" value="72%" />
            </ClassroomRow>
          </>
        )}

        {STAGES.map((s, i) => (
          <section key={s.id} className="max-w-7xl mx-auto px-6 lg:px-10 py-8">
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Stage {i + 1}</div>
                <h2 className="mt-1 font-heading text-3xl font-bold flex items-center gap-3">
                  <span className="size-9 rounded-2xl grid place-items-center" style={{ background: `color-mix(in oklch, ${s.color} 14%, white)` }}>
                    <s.icon className="size-4" style={{ color: s.color }} />
                  </span>
                  {s.label}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{s.description}</p>
              </div>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {s.tools.map((t) => (
                <a
                  key={t.to}
                  href={signedIn ? t.to : "/auth"}
                  className="group rounded-2xl bg-white border border-border shadow-soft p-5 hover:shadow-brand hover:-translate-y-0.5 transition flex items-center justify-between"
                >
                  <span className="flex items-center gap-3">
                    <span className="size-10 rounded-xl grid place-items-center bg-muted"><t.icon className="size-4" /></span>
                    <span className="font-heading text-base font-bold">{t.label}</span>
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground transition" />
                </a>
              ))}
            </div>
          </section>
        ))}
      </main>
      <SiteFooter />
    </div>
  );
}

function ClassroomRow({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-6">
      <div className="mb-4">
        <h2 className="font-heading text-2xl font-bold">{title}</h2>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
      <div className="grid md:grid-cols-3 gap-4">{children}</div>
    </section>
  );
}

function ContinueCard({ title, meta, to, accent }: { title: string; meta: string; to: string; accent: string }) {
  return (
    <a href={to} className="rounded-2xl bg-white border border-border shadow-soft p-5 hover:shadow-brand hover:-translate-y-0.5 transition block">
      <div className="h-1.5 rounded-full bg-muted overflow-hidden"><div className="h-full w-2/3 rounded-full" style={{ background: accent }} /></div>
      <div className="mt-4 font-heading text-lg font-bold">{title}</div>
      <div className="text-xs text-muted-foreground mt-1">{meta}</div>
    </a>
  );
}
function MissionCard({ label, copy, to }: { label: string; copy: string; to: string }) {
  return (
    <a href={to} className="rounded-2xl border border-border bg-white shadow-soft p-5 hover:shadow-brand transition block">
      <div className="font-heading text-lg font-bold">{label}</div>
      <div className="text-xs text-muted-foreground mt-1">{copy}</div>
    </a>
  );
}
function ProgressCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white border border-border shadow-soft p-5">
      <div className="text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-2 font-heading text-3xl font-bold">{value}</div>
    </div>
  );
}

