import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * AppStatGrid — responsive grid host for AppMetricCard tiles.
 *
 * Standardizes the KPI-row grid used on dashboards, weekly reports and
 * analytics. Defaults to auto-fit at ~14rem min so 2/3/4 columns fall out
 * of the viewport without media queries.
 */
export type AppStatGridProps = HTMLAttributes<HTMLDivElement> & {
  min?: string;
  gap?: "sm" | "md" | "lg";
};

const GAP = { sm: "gap-3", md: "gap-4", lg: "gap-6" } as const;

export function AppStatGrid({
  className, style, min = "14rem", gap = "md", ...rest
}: AppStatGridProps) {
  return (
    <div
      className={cn("grid", GAP[gap], className)}
      style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${min}, 1fr))`, ...style }}
      {...rest}
    />
  );
}
