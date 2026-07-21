import { memo } from "react";
import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  Rocket, NotebookPen, Target, Layers, FileText, MessageCircle,
  Brain, CalendarDays, HelpCircle, Library,
} from "lucide-react";
import { cn } from "@/lib/utils";

const QuickActionsPanel = memo(function QuickActionsPanel() {
  const tint = "text-foreground bg-muted";
  const actions: Array<{ label: string; to: string; icon: LucideIcon }> = [
    { label: "Start Study Session", to: "/study-hub/new", icon: Rocket },
    { label: "Generate Notes", to: "/notes/workspace", icon: NotebookPen },
    { label: "Generate Quiz", to: "/ai/quiz", icon: Target },
    { label: "Generate Flashcards", to: "/ai/flashcards", icon: Layers },
    { label: "Upload PDF", to: "/study-hub/new", icon: FileText },
    { label: "Tutor", to: "/raman", icon: MessageCircle },
    { label: "Mind Map", to: "/ai/mindmap", icon: Brain },
    { label: "Revision Planner", to: "/analytics", icon: CalendarDays },
    { label: "Practice PYQs", to: "/pyqs", icon: HelpCircle },
    { label: "Open Library", to: "/library", icon: Library },
  ];
  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
      {actions.map((a) => (
        <Link key={a.label} to={a.to}
          className="group flex items-center gap-2 rounded-lg border border-border/60 bg-card p-2.5 hover:border-primary/50 hover:shadow-sm transition">
          <div className={cn("grid size-8 shrink-0 place-items-center rounded-lg", tint)}>
            <a.icon className="size-4" aria-hidden />
          </div>
          <span className="text-[12px] font-semibold truncate group-hover:text-primary transition">{a.label}</span>
        </Link>
      ))}
    </div>
  );
});

export default QuickActionsPanel;
