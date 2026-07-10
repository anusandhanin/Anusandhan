import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * AppFilters — chip row for one-or-many filter selection.
 *
 * Purely presentational. Selection state, single/multi behavior, and
 * persistence are owned by the caller — this primitive only renders.
 */
export type AppFilterOption = {
  value: string;
  label: ReactNode;
  count?: number;
};

export type AppFiltersProps = {
  options: AppFilterOption[];
  selected: string[];
  onToggle: (value: string) => void;
  className?: string;
  size?: "sm" | "md";
};

export function AppFilters({ options, selected, onToggle, className, size = "md" }: AppFiltersProps) {
  const set = new Set(selected);
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {options.map((opt) => {
        const active = set.has(opt.value);
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onToggle(opt.value)}
            aria-pressed={active}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              size === "sm" ? "h-7 px-2.5 text-[12px]" : "h-8 px-3 text-[13px]",
              active
                ? "border-transparent bg-brand text-brand-foreground"
                : "border-border/60 bg-card/60 text-foreground hover:bg-muted/60",
            )}
          >
            {active ? <Check className="size-3" aria-hidden /> : null}
            <span>{opt.label}</span>
            {typeof opt.count === "number" ? (
              <span className={cn("tabular-nums text-[11px]", active ? "opacity-80" : "text-muted-foreground")}>
                {opt.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
