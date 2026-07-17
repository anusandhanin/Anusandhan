// Sticky learning-context header used across Classroom tools.
// Reads the shared study context and shows exam / subject / chapter /
// mastery / quick-switch so users never lose their bearings when moving
// between Notes, Flashcards, Quiz, Practice, Mind Map, Revision or Raman.

import { Link } from "@tanstack/react-router";
import {
  BookOpen, Brain, Clock, GraduationCap, Layers, MessageSquare,
  NotebookPen, RefreshCw, Rocket, Sparkles, Target,
} from "lucide-react";
import { useOptionalStudyContext, type StudyTool } from "@/lib/study-context";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TOOLS: { tool: StudyTool; to: string; label: string; icon: typeof BookOpen }[] = [
  { tool: "notes",      to: "/notes",               label: "Notes",      icon: NotebookPen },
  { tool: "flashcards", to: "/ai/smart-flashcards", label: "Flashcards", icon: Sparkles },
  { tool: "quiz",       to: "/ai/quiz-generator",   label: "Quiz",       icon: Target },
  { tool: "practice",   to: "/pyqs",                label: "Practice",   icon: Layers },
  { tool: "mindmap",    to: "/ai/mind-maps",        label: "Mind Map",   icon: Brain },
  { tool: "revision",   to: "/revision",            label: "Revision",   icon: RefreshCw },
  { tool: "raman",      to: "/raman",               label: "Ask Raman",  icon: MessageSquare },
];

export function StudyContextHeader({ className }: { className?: string }) {
  const ctx = useOptionalStudyContext();
  if (!ctx || !ctx.examId) return null;

  const last = ctx.lastActivity ? new Date(ctx.lastActivity) : null;
  const lastLabel = last ? relativeTime(last) : "just now";

  return (
    <div
      className={cn(
        "sticky top-0 z-30 border-b border-canvas-hairline bg-canvas-bg/95 backdrop-blur",
        className,
      )}
    >
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-canvas-bg-alt text-canvas-ink">
          <GraduationCap className="size-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="rounded-full bg-canvas-bg-alt px-2 py-0.5 font-semibold uppercase tracking-wide text-canvas-ink">
              {ctx.examName ?? ctx.examId}
            </span>
            {ctx.subject && (
              <>
                <span className="text-canvas-ink/50">›</span>
                <span className="font-semibold text-canvas-ink">{ctx.subject}</span>
              </>
            )}
            {ctx.chapter && (
              <>
                <span className="text-canvas-ink/50">›</span>
                <span className="font-semibold text-canvas-ink">{ctx.chapter}</span>
              </>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[11px] text-canvas-ink/60">
            <span className="inline-flex items-center gap-1">
              <BookOpen className="size-3" /> {ctx.chapterMastery}% chapter
            </span>
            <span className="inline-flex items-center gap-1">
              <Target className="size-3" /> {ctx.subjectProgress}% subject
            </span>
            <span className="inline-flex items-center gap-1">
              <Rocket className="size-3" /> {ctx.examReadiness}% exam-ready
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" /> last active {lastLabel}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {TOOLS.map((t) => {
            const active = ctx.activeTool === t.tool;
            return (
              <Link key={t.tool} to={t.to} onClick={() => ctx.setActiveTool(t.tool)}>
                <Button
                  size="sm"
                  variant="ghost"
                  className={cn(
                    "h-8 rounded-full px-2.5 text-[11px] font-medium",
                    active
                      ? "bg-canvas-bg-alt text-canvas-ink"
                      : "text-canvas-ink/60 hover:text-canvas-ink hover:bg-canvas-bg-alt/70",
                  )}
                >
                  <t.icon className="mr-1 size-3.5" /> {t.label}
                </Button>
              </Link>
            );
          })}
          <Link to="/exam-hub">
            <Button
              size="sm"
              className="ml-1 h-8 rounded-full bg-canvas-ink text-canvas-bg text-[11px] hover:bg-canvas-ink/90"
            >
              <Rocket className="mr-1 size-3.5" /> Switch exam
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

function relativeTime(d: Date): string {
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}
