/**
 * GoalPicker — 8 chips shown before a session starts.
 */
import { ALL_GOALS, policyFor } from "@/lib/session/goals";
import type { SessionGoal } from "@/lib/session/types";
import { cn } from "@/lib/utils";

interface Props {
  value?: SessionGoal;
  onChange: (g: SessionGoal) => void;
  className?: string;
}

export function GoalPicker({ value, onChange, className }: Props) {
  return (
    <div className={cn("grid grid-cols-2 sm:grid-cols-4 gap-2", className)} role="radiogroup" aria-label="Choose your goal">
      {ALL_GOALS.map((g) => {
        const p = policyFor(g);
        const selected = value === g;
        return (
          <button
            key={g}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(g)}
            className={cn(
              "text-left rounded-xl border p-3 transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? "border-primary bg-primary/5"
                : "border-border bg-card hover:bg-accent/40",
            )}
          >
            <div className="text-sm font-medium">{p.label}</div>
            <div className="text-xs text-muted-foreground mt-1">{p.tagline}</div>
          </button>
        );
      })}
    </div>
  );
}
