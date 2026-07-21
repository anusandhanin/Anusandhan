// Contextual quick actions near Raman conversations — each action wires
// directly into an existing workspace surface. Chrome uses the canvas
// language so nothing competes with the transcript.
import { useRamanContext } from "@/lib/raman-context";
import { Eyebrow } from "@/components/canvas";
import {
  FileText, Sparkles, BookOpen, Brain, Network, GraduationCap,
  ArrowRight, RefreshCw,
} from "lucide-react";

type Action = { label: string; icon: React.ComponentType<{ className?: string }>; to: string };

export function RamanSuggestedActions() {
  const { chapter, exam } = useRamanContext();
  const slug = chapter?.slug;

  const actions: Action[] = [];
  if (slug) {
    actions.push({ label: "Continue Classroom", icon: BookOpen, to: `/classroom/${slug}` });
    actions.push({ label: "Generate Quiz", icon: Sparkles, to: `/ai/quiz-generator?chapter=${slug}` });
    actions.push({ label: "Create Notes", icon: FileText, to: `/notes/workspace?chapter=${slug}` });
    actions.push({ label: "Flashcards", icon: Brain, to: `/ai/flashcards?chapter=${slug}` });
    actions.push({ label: "Mind Map", icon: Network, to: `/ai/mind-map?chapter=${slug}` });
  } else if (exam) {
    actions.push({ label: "Open Classroom", icon: BookOpen, to: `/classroom` });
    actions.push({ label: "Exam Hub", icon: GraduationCap, to: `/exam-hub/${exam.id}` });
  }
  actions.push({ label: "Revise Later", icon: RefreshCw, to: `/revision` });

  if (!actions.length) return null;

  return (
    <div className="space-y-2">
      <Eyebrow>Quick actions</Eyebrow>
      <div className="flex flex-wrap gap-1.5">
        {actions.map((a) => {
          const Icon = a.icon;
          return (
            <a
              key={a.to + a.label}
              href={a.to}
              className="inline-flex items-center gap-1.5 rounded-full bg-canvas-bg-alt/60 px-3 py-1.5 text-xs font-medium text-canvas-ink/80 hover:bg-canvas-ink hover:text-canvas-bg transition"
            >
              <Icon className="size-3" /> {a.label}
              <ArrowRight className="size-3 opacity-60" />
            </a>
          );
        })}
      </div>
    </div>
  );
}
