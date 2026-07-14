/**
 * V7 — Universal Context Bar.
 *
 * A slim, non-intrusive bar surfaces the student's current learning
 * frame: Exam · Subject · Chapter · Concept · Stage · Session XP.
 * All values are optional — the bar hides entirely when nothing is
 * active. Consumes existing hooks (student identity, workspace stage)
 * and never fetches its own data.
 */
import { useMemo } from "react";
import { GraduationCap, Layers, BookOpen, Sparkles, Timer, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { STAGE_META, type WorkspaceStage } from "@/lib/workspace-flow";

export type ContextBarProps = {
  exam?: string;
  subject?: string;
  chapter?: string;
  concept?: string;
  stage?: WorkspaceStage;
  estimatedMinutes?: number;
  sessionXP?: number;
  className?: string;
};

export function UniversalContextBar(props: ContextBarProps) {
  const items = useMemo(() => {
    const out: Array<{ icon: typeof BookOpen; label: string; value: string }> = [];
    if (props.exam)    out.push({ icon: GraduationCap, label: "Exam",    value: props.exam });
    if (props.subject) out.push({ icon: Layers,        label: "Subject", value: props.subject });
    if (props.chapter) out.push({ icon: BookOpen,      label: "Chapter", value: props.chapter });
    if (props.concept) out.push({ icon: Sparkles,      label: "Concept", value: props.concept });
    return out;
  }, [props.exam, props.subject, props.chapter, props.concept]);

  const stage = props.stage ? STAGE_META[props.stage] : null;
  if (!items.length && !stage && props.sessionXP == null && props.estimatedMinutes == null) {
    return null;
  }

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border/60 bg-card/70 px-4 py-2 text-xs backdrop-blur-sm motion-fx-fade",
        props.className,
      )}
      role="region"
      aria-label="Current learning context"
    >
      {items.map((it) => {
        const Icon = it.icon;
        return (
          <span key={it.label} className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
            <Icon className="h-3.5 w-3.5 shrink-0 text-primary/70" aria-hidden />
            <span className="truncate">
              <span className="sr-only">{it.label}: </span>
              <span className="font-medium text-foreground">{it.value}</span>
            </span>
          </span>
        );
      })}
      {stage && (
        <span className="flex items-center gap-1.5 rounded-full bg-primary/10 px-2 py-0.5 text-primary">
          <stage.icon className="h-3.5 w-3.5" aria-hidden />
          <span className="font-medium">{stage.label}</span>
        </span>
      )}
      {props.estimatedMinutes != null && (
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <Timer className="h-3.5 w-3.5" aria-hidden />
          <span>{props.estimatedMinutes} min left</span>
        </span>
      )}
      {props.sessionXP != null && (
        <span className="ml-auto flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2 py-0.5 text-amber-600 dark:text-amber-400">
          <Zap className="h-3.5 w-3.5" aria-hidden />
          <span className="font-semibold tabular-nums">+{props.sessionXP} XP</span>
        </span>
      )}
    </div>
  );
}

const props: ContextBarProps = {};
export type { ContextBarProps as UniversalContextBarProps };
export const _stableRef = props;
