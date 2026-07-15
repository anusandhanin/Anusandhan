/**
 * ConfidencePrompt — three-way self-report after each answer.
 */
import type { Confidence } from "@/lib/session/types";
import { cn } from "@/lib/utils";

const OPTIONS: { value: Confidence; label: string }[] = [
  { value: "high",  label: "Very confident" },
  { value: "some",  label: "Somewhat" },
  { value: "guess", label: "Guess" },
];

interface Props {
  value?: Confidence;
  onChange: (c: Confidence) => void;
  className?: string;
}

export function ConfidencePrompt({ value, onChange, className }: Props) {
  return (
    <div className={cn("rounded-xl border bg-card p-3", className)} role="group" aria-label="How confident were you?">
      <div className="text-xs text-muted-foreground mb-2">How confident were you?</div>
      <div className="flex gap-2">
        {OPTIONS.map((o) => {
          const selected = value === o.value;
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onChange(o.value)}
              aria-pressed={selected}
              className={cn(
                "flex-1 rounded-lg border px-3 py-2 text-xs font-medium transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                selected ? "border-primary bg-primary/10" : "border-border bg-background hover:bg-accent/40",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
