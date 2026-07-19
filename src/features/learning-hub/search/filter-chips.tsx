import { cn } from "@/lib/utils";
import { FILTER_CHIPS, type SearchFilter } from "./types";

interface Props {
  value: SearchFilter;
  onChange: (f: SearchFilter) => void;
}

export function LearningFilterChips({ value, onChange }: Props) {
  return (
    <div
      role="tablist"
      aria-label="Filter learning content"
      className="flex flex-wrap gap-2"
    >
      {FILTER_CHIPS.map((c) => {
        const active = c.id === value;
        return (
          <button
            key={c.id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(c.id)}
            className={cn(
              "px-3.5 py-1.5 rounded-full text-sm border transition-all",
              active
                ? "bg-foreground text-background border-foreground shadow-sm"
                : "bg-card/60 text-muted-foreground border-border/60 hover:text-foreground hover:border-border",
            )}
          >
            {c.label}
          </button>
        );
      })}
    </div>
  );
}
