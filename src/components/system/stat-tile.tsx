/**
 * V8 — Stat tile primitive.
 *
 * One layout for every "big number + label + trend" surface: profile
 * stats, exam-hub metrics, mock analytics, dashboard KPIs. Only the
 * content changes; visual language stays identical.
 *
 * @example
 * <StatTile label="Study Streak" value={12} unit="days" trend="up" delta="+3" icon={<Flame />} />
 */
import type { ReactNode } from "react";
import { ArrowDown, ArrowRight, ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

export type StatTileTrend = "up" | "down" | "flat";
export type StatTileTone = "default" | "primary" | "success" | "warning" | "danger";

export type StatTileProps = {
  label: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  trend?: StatTileTrend;
  delta?: ReactNode;
  tone?: StatTileTone;
  className?: string;
  onClick?: () => void;
  ariaLabel?: string;
};

const toneClass: Record<StatTileTone, string> = {
  default: "bg-card/60 border-border/60",
  primary: "bg-primary/5 border-primary/20",
  success: "bg-emerald-500/5 border-emerald-500/20",
  warning: "bg-amber-500/5 border-amber-500/20",
  danger:  "bg-red-500/5 border-red-500/20",
};

const trendIcon: Record<StatTileTrend, typeof ArrowUp> = {
  up: ArrowUp,
  down: ArrowDown,
  flat: ArrowRight,
};

const trendColor: Record<StatTileTrend, string> = {
  up: "text-emerald-600 dark:text-emerald-400",
  down: "text-red-600 dark:text-red-400",
  flat: "text-muted-foreground",
};

export function StatTile({
  label,
  value,
  unit,
  hint,
  icon,
  trend,
  delta,
  tone = "default",
  className,
  onClick,
  ariaLabel,
}: StatTileProps) {
  const TrendIcon = trend ? trendIcon[trend] : null;
  const Root = onClick ? "button" : "div";
  return (
    <Root
      type={onClick ? "button" : undefined}
      onClick={onClick}
      aria-label={ariaLabel}
      className={cn(
        "flex flex-col gap-2 rounded-2xl border p-4 text-left transition-colors",
        "motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.2,0,0,1)]",
        toneClass[tone],
        onClick && "hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        {icon ? (
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-background/60 text-primary">
            {icon}
          </span>
        ) : null}
      </div>
      <div className="flex flex-wrap items-baseline gap-1">
        <span className="text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
          {value}
        </span>
        {unit ? <span className="text-sm text-muted-foreground">{unit}</span> : null}
      </div>
      {(trend || delta || hint) && (
        <div className="flex items-center gap-1.5 text-xs">
          {TrendIcon ? (
            <TrendIcon className={cn("h-3.5 w-3.5", trend && trendColor[trend])} aria-hidden />
          ) : null}
          {delta ? (
            <span className={cn("font-medium", trend && trendColor[trend])}>{delta}</span>
          ) : null}
          {hint ? <span className="text-muted-foreground">{hint}</span> : null}
        </div>
      )}
    </Root>
  );
}
