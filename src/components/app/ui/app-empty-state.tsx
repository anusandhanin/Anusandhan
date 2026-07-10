import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * AppEmptyState — the canonical zero-data state.
 *
 * Standardized so every empty view feels the same: illustration slot,
 * headline, explanation, primary + secondary action. Uses app tokens.
 */
export type AppEmptyStateProps = {
  illustration?: ReactNode;
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  primaryAction?: ReactNode;
  secondaryAction?: ReactNode;
  className?: string;
};

export function AppEmptyState({
  illustration, icon, title, description, primaryAction, secondaryAction, className,
}: AppEmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border/70",
        "bg-muted/30 px-6 py-10 text-center",
        className,
      )}
    >
      {illustration ?? (icon ? (
        <div className="grid size-14 place-items-center rounded-2xl bg-card border border-border/60 text-muted-foreground shadow-[var(--shadow-card,0_1px_2px_rgba(0,0,0,0.04))]">
          {icon}
        </div>
      ) : null)}
      <div className="max-w-md space-y-1">
        <h3 className="font-heading text-base font-semibold text-foreground">{title}</h3>
        {description ? (
          <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
        ) : null}
      </div>
      {(primaryAction || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {primaryAction}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
