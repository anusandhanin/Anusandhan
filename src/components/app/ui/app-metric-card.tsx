import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { AppCard, type AppCardProps } from "./app-card";

/**
 * AppMetricCard — label + big value + optional delta.
 *
 * Canonical KPI tile for dashboards, analytics, weekly reports. Consumes
 * app tokens; delta arrow uses the success/danger tokens.
 */
export type AppMetricCardProps = Omit<AppCardProps, "children"> & {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  /** Positive delta = up, negative = down, zero/null = flat. */
  deltaPct?: number | null;
  deltaLabel?: ReactNode;
};

export function AppMetricCard({
  label, value, hint, icon, deltaPct, deltaLabel, className, ...rest
}: AppMetricCardProps) {
  const direction =
    deltaPct == null || Number.isNaN(deltaPct) ? "flat"
    : deltaPct > 0 ? "up"
    : deltaPct < 0 ? "down"
    : "flat";
  const DeltaIcon = direction === "up" ? ArrowUp : direction === "down" ? ArrowDown : Minus;
  const deltaColor =
    direction === "up" ? "text-emerald-600 dark:text-emerald-400"
    : direction === "down" ? "text-red-600 dark:text-red-400"
    : "text-muted-foreground";

  return (
    <AppCard className={cn("flex flex-col gap-3", className)} {...rest}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </p>
        {icon ? (
          <span className="size-8 grid place-items-center rounded-lg bg-muted/60 text-muted-foreground shrink-0">
            {icon}
          </span>
        ) : null}
      </div>
      <div className="font-heading text-3xl font-semibold tracking-tight text-foreground tabular-nums">
        {value}
      </div>
      {(deltaPct != null || hint) && (
        <div className="flex items-center justify-between gap-2 text-xs">
          {deltaPct != null ? (
            <span className={cn("inline-flex items-center gap-1 font-medium", deltaColor)}>
              <DeltaIcon className="size-3.5" />
              <span className="tabular-nums">{Math.abs(deltaPct).toFixed(1)}%</span>
              {deltaLabel ? <span className="text-muted-foreground font-normal">{deltaLabel}</span> : null}
            </span>
          ) : <span />}
          {hint ? <span className="text-muted-foreground">{hint}</span> : null}
        </div>
      )}
    </AppCard>
  );
}
