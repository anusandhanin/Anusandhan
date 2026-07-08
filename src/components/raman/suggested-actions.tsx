// Contextual quick actions that appear near Raman conversations —
// every action wires directly into an existing workspace surface so
// students never have to leave Raman to act on a suggestion.
import { Link } from "@tanstack/react-router";
import { useRamanContext } from "@/lib/raman-context";
import {
  FileText, Sparkles, BookOpen, Brain, Network, GraduationCap,
  ArrowRight, RefreshCw,
} from "lucide-react";

type Action = { label: string; icon: React.ComponentType<{ className?: string }>; to: string };

export function RamanSuggestedActions() {
  const { chapter, exam } = useRamanContext();
  const chapterId = chapter?.chapterId;

  const actions: Action[] = [];
  if (chapterId) {
    actions.push({ label: "Continue Classroom", icon: BookOpen, to: `/classroom/chapter/${chapterId}` });
    actions.push({ label: "Generate Quiz", icon: Sparkles, to: `/ai/quiz-generator?chapter=${chapterId}` });
    actions.push({ label: "Create Notes", icon: FileText, to: `/ai/notes?chapter=${chapterId}` });
    actions.push({ label: "Flashcards", icon: Brain, to: `/ai/flashcards?chapter=${chapterId}` });
    actions.push({ label: "Mind Map", icon: Network, to: `/ai/mind-map?chapter=${chapterId}` });
  } else if (exam) {
    actions.push({ label: "Open Classroom", icon: BookOpen, to: `/classroom` });
    actions.push({ label: "Exam Hub", icon: GraduationCap, to: `/exam-hub/${exam.id}` });
  }
  actions.push({ label: "Revise Later", icon: RefreshCw, to: `/revision` });

  if (!actions.length) return null;

  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Quick actions
      </div>
      <div className="flex flex-wrap gap-1.5">
        {actions.map((a) => {
          const Icon = a.icon;
          return (
            <Link
              key={a.to + a.label}
              to={a.to}
              className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/60 backdrop-blur px-3 py-1 text-xs font-medium text-foreground/80 hover:bg-primary/10 hover:text-primary hover:border-primary/40 transition"
            >
              <Icon className="size-3" /> {a.label}
              <ArrowRight className="size-3 opacity-50" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
