/**
 * LivingProgress — mission-style progress. Not a static %.
 */
import { cn } from "@/lib/utils";

export interface MissionStep {
  label: string;
  done?: boolean;
  progress?: { current: number; total: number };
}

interface Props {
  steps: MissionStep[];
  etaMinutes?: number;
  className?: string;
}

export function LivingProgress({ steps, etaMinutes, className }: Props) {
  const done = steps.filter((s) => s.done || (s.progress && s.progress.current >= s.progress.total)).length;
  const pct = Math.round((done / Math.max(1, steps.length)) * 100);

  return (
    <div className={cn("rounded-xl border bg-card p-4", className)}>
      <div className="flex items-baseline justify-between">
        <div className="text-sm font-medium">Today's Mission</div>
        {typeof etaMinutes === "number" && (
          <div className="text-xs text-muted-foreground">~{etaMinutes} min left</div>
        )}
      </div>
      <div
        className="mt-3 h-2 w-full rounded-full bg-muted overflow-hidden"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full bg-primary transition-[width] duration-500 ease-out motion-reduce:transition-none"
          style={{ width: `${pct}%` }}
        />
      </div>
      <ul className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        {steps.map((s, i) => (
          <li key={i} className="flex items-center gap-2 text-muted-foreground">
            <span
              aria-hidden
              className={cn(
                "inline-block h-1.5 w-1.5 rounded-full",
                s.done ? "bg-primary" : "bg-muted-foreground/40",
              )}
            />
            <span className="truncate">
              {s.label}
              {s.progress ? ` ${s.progress.current}/${s.progress.total}` : s.done ? " ✔" : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
