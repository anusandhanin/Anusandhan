import { memo } from "react";
import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  Rocket, NotebookPen, Target, Layers, FileText, MessageCircle,
  Brain, CalendarDays, HelpCircle, Library,
} from "lucide-react";
import { cn } from "@/lib/utils";

const QuickActionsPanel = memo(function QuickActionsPanel() {
  const actions: Array<{ label: string; to: string; icon: LucideIcon; tint: string }> = [
    { label: "Start Study Session", to: "/study-hub/new", icon: Rocket, tint: "text-primary bg-primary/10" },
    { label: "Generate Notes", to: "/ai/notes", icon: NotebookPen, tint: "text-violet-500 bg-violet-500/10" },
    { label: "Generate Quiz", to: "/ai/quiz", icon: Target, tint: "text-emerald-500 bg-emerald-500/10" },
    { label: "Generate Flashcards", to: "/ai/flashcards", icon: Layers, tint: "text-amber-500 bg-amber-500/10" },
    { label: "Upload PDF", to: "/study-hub/new", icon: FileText, tint: "text-sky-500 bg-sky-500/10" },
    { label: "AI Tutor", to: "/raman", icon: MessageCircle, tint: "text-rose-500 bg-rose-500/10" },
    { label: "Mind Map", to: "/ai/mindmap", icon: Brain, tint: "text-primary bg-primary/10" },
    { label: "Revision Planner", to: "/analytics", icon: CalendarDays, tint: "text-violet-500 bg-violet-500/10" },
    { label: "Practice PYQs", to: "/pyqs", icon: HelpCircle, tint: "text-emerald-500 bg-emerald-500/10" },
    { label: "Open Library", to: "/library", icon: Library, tint: "text-sky-500 bg-sky-500/10" },
  ];
  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
      {actions.map((a) => (
        <Link key={a.label} to={a.to}
          className="group flex items-center gap-2 rounded-lg border border-border/60 bg-card p-2.5 hover:border-primary/50 hover:shadow-sm transition">
          <div className={cn("grid size-8 shrink-0 place-items-center rounded-lg", a.tint)}>
            <a.icon className="size-4" aria-hidden />
          </div>
          <span className="text-[12px] font-semibold truncate group-hover:text-primary transition">{a.label}</span>
        </Link>
      ))}
    </div>
  );
});

export default QuickActionsPanel;
