/**
 * ConceptStrengthBadge — subtle indicator for a concept's current graph
 * strength. Consistent language across Reader, Quiz review, Flashcards,
 * Concept Pages, and Search. Never alarming.
 */
import { cn } from "@/lib/utils";
import type { ConceptStrength } from "@/lib/learning-graph";

const LABEL: Record<ConceptStrength, string> = {
  unknown: "Not seen yet",
  weak: "Needs attention",
  shaky: "Needs review",
  steady: "Stable",
  strong: "Strong",
  mastered: "Mastered",
};

const DOT: Record<ConceptStrength, string> = {
  unknown:  "bg-muted-foreground/40",
  weak:     "bg-destructive",
  shaky:    "bg-amber-500",
  steady:   "bg-sky-500",
  strong:   "bg-emerald-500",
  mastered: "bg-emerald-600",
};

export function ConceptStrengthBadge({
  strength,
  showLabel = true,
  className,
}: {
  strength: ConceptStrength;
  showLabel?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border bg-card px-2 py-0.5 text-[11px] font-medium text-foreground",
        className,
      )}
      role="status"
      aria-label={`Concept strength: ${LABEL[strength]}`}
    >
      <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", DOT[strength])} />
      {showLabel && <span>{LABEL[strength]}</span>}
    </span>
  );
}
