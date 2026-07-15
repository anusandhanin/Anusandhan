/**
 * V8 — Timeline item primitive.
 *
 * One visual language for every dot-and-line timeline in the app:
 * Learning Journey, History, Achievements, Study Sessions, Mission
 * History, Mock Timeline. Compose inside any container — the primitive
 * only renders one row.
 *
 * @example
 * <ol className="space-y-1">
 *   <TimelineItem title="Completed Chapter 4" timestamp="2h ago" tone="success" />
 *   <TimelineItem title="Started Mock #12" timestamp="Yesterday" />
 * </ol>
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type TimelineTone = "default" | "primary" | "success" | "warning" | "danger" | "muted";

export type TimelineItemProps = {
  title: ReactNode;
  description?: ReactNode;
  timestamp?: ReactNode;
  icon?: ReactNode;
  tone?: TimelineTone;
  action?: ReactNode;
  isLast?: boolean;
  className?: string;
};

const dotTone: Record<TimelineTone, string> = {
  default: "bg-primary",
  primary: "bg-primary",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger:  "bg-red-500",
  muted:   "bg-muted-foreground/50",
};

export function TimelineItem({
  title,
  description,
  timestamp,
  icon,
  tone = "default",
  action,
  isLast,
  className,
}: TimelineItemProps) {
  return (
    <li className={cn("relative flex gap-3 pb-4", isLast && "pb-0", className)}>
      <div className="flex flex-col items-center">
        <span
          className={cn(
            "mt-1.5 grid h-3 w-3 place-items-center rounded-full ring-4 ring-background",
            dotTone[tone],
          )}
          aria-hidden
        >
          {icon ? <span className="text-[10px] text-primary-foreground">{icon}</span> : null}
        </span>
        {!isLast && <span className="mt-1 w-px flex-1 bg-border" aria-hidden />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <p className="min-w-0 text-sm font-medium text-foreground">{title}</p>
          {timestamp ? (
            <time className="shrink-0 text-xs text-muted-foreground">{timestamp}</time>
          ) : null}
        </div>
        {description ? (
          <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
        ) : null}
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
    </li>
  );
}
