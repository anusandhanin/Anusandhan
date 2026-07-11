import { Link } from "@tanstack/react-router";
import {
  FileText, Wand2, Layers, Network, Image as ImageIcon,
  Sparkles, BookOpen, GraduationCap, Brain, Compass, Bot, Calculator,
} from "lucide-react";

type Feature = {
  to: string;
  label: string;
  hero: string;
  icon: React.ComponentType<{ className?: string }>;
};

const FEATURES: Feature[] = [
  { to: "/ai/notes", label: "Notes", hero: "Generate beautiful AI notes from any topic.", icon: FileText },
  { to: "/ai/quiz-studio", label: "Quiz", hero: "Challenge yourself with adaptive quizzes.", icon: Wand2 },
  { to: "/ai/flashcards-studio", label: "Flashcards", hero: "Remember more using spaced repetition.", icon: Layers },
  { to: "/ai/mind-maps", label: "Mind Maps", hero: "Visualize complex ideas instantly.", icon: Network },
  { to: "/ai/infographics", label: "Infographics", hero: "Understand visually.", icon: ImageIcon },
  { to: "/ai/nova", label: "AI Explain", hero: "Ask Raman anything.", icon: Bot },
  { to: "/ai/pdf", label: "PDF Summary", hero: "Turn any PDF into a study companion.", icon: BookOpen },
  { to: "/ai/doubt-solver", label: "Doubt Solver", hero: "Get instant, step-by-step help.", icon: Sparkles },
  { to: "/ai/smart-flashcards", label: "Formula Sheet", hero: "Every formula, one tap away.", icon: Calculator },
  { to: "/ai/mock-tests", label: "Mock Tests", hero: "Simulate the real exam.", icon: GraduationCap },
  { to: "/exam-hub", label: "PYQs", hero: "Master previous year questions.", icon: Brain },
  { to: "/ai/tutor", label: "Concept Visualizer", hero: "See how ideas connect.", icon: Compass },
];

export function StudyFeaturesGrid() {
  return (
    <section aria-label="Study Features" className="mt-8">
      <div className="flex items-baseline justify-between mb-4 px-1">
        <div>
          <h2 className="font-heading text-xl font-black tracking-tight">Study Features</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Study your way — every feature is a complete workspace, connected to your learning intelligence.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {FEATURES.map((f) => (
          <Link
            key={f.to + f.label}
            to={f.to}
            className="group rounded-3xl border border-border bg-card p-4 hover:border-foreground/20 hover:shadow-sm transition"
          >
            <div className="size-10 rounded-2xl bg-muted grid place-items-center mb-3 group-hover:bg-foreground group-hover:text-background transition">
              <f.icon className="size-5" />
            </div>
            <div className="font-heading font-extrabold text-sm truncate">{f.label}</div>
            <p className="text-[11px] text-muted-foreground mt-1 line-clamp-2">{f.hero}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
