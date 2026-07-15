/**
 * ContextualLoader — themed loading states so the interface always
 * says something useful instead of a generic spinner. Reuses the
 * existing motion tokens (`animate-fade-in`, `animate-pulse`) and
 * design tokens; no new colours.
 *
 * Pass one of the presets or a bespoke `message`.
 */
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export type LoaderPreset =
  | "session"
  | "concepts"
  | "journey"
  | "progress"
  | "recommendations"
  | "reader"
  | "flashcards"
  | "quiz"
  | "generic";

const PRESET_MESSAGE: Record<LoaderPreset, string> = {
  session:         "Preparing your learning session…",
  concepts:        "Finding related concepts…",
  journey:         "Building today's journey…",
  progress:        "Analyzing your progress…",
  recommendations: "Choosing the best next step…",
  reader:          "Opening your reading workspace…",
  flashcards:      "Ordering cards for memory…",
  quiz:            "Adapting difficulty to you…",
  generic:         "Just a moment…",
};

interface Props {
  preset?: LoaderPreset;
  message?: string;
  className?: string;
  compact?: boolean;
}

export function ContextualLoader({
  preset = "generic",
  message,
  className,
  compact = false,
}: Props) {
  const text = message ?? PRESET_MESSAGE[preset];
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center gap-2.5 rounded-xl border bg-card px-3.5 py-2.5 text-sm text-muted-foreground animate-fade-in",
        compact && "px-2.5 py-1.5 text-xs",
        className,
      )}
    >
      <Sparkles
        className={cn("h-4 w-4 text-primary animate-pulse", compact && "h-3.5 w-3.5")}
        aria-hidden
      />
      <span>{text}</span>
    </div>
  );
}
