/**
 * Raman Quest — victory overlay.
 *
 * Small, warm chapter-completion moment. Not a modal — an inline card
 * shown while the report loads.
 */
import { Sparkles } from "lucide-react";
import type { QuestTheme } from "@/lib/quest/themes";
import { cn } from "@/lib/utils";
import { MOTION } from "@/lib/motion-tokens";

type Props = {
  theme: QuestTheme;
  chapter: string | null;
  masteryDelta?: number;
  retentionPct?: number;
};

export function QuestVictory({ theme, chapter, masteryDelta = 14, retentionPct = 87 }: Props) {
  const Icon = theme.icon;
  return (
    <div
      className={cn(
        "rounded-3xl border border-border bg-card p-6 sm:p-8 text-center space-y-3 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95",
        theme.backdropClass,
        MOTION.slow,
      )}
      role="status"
      aria-live="polite"
    >
      <div className={cn("mx-auto grid size-14 place-items-center rounded-full bg-primary/10 motion-safe:animate-pulse", theme.accentClass)}>
        <Icon className="size-7" aria-hidden />
      </div>
      <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
        Knowledge crystal restored
      </p>
      <h3 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
        {chapter ? `${chapter} chapter complete` : "Quest complete"}
      </h3>
      <div className="flex flex-wrap justify-center gap-4 text-sm text-muted-foreground">
        <span>Mastery +{masteryDelta}%</span>
        <span>Retention {retentionPct}%</span>
        <span className="inline-flex items-center gap-1 text-primary"><Sparkles className="size-3.5" aria-hidden /> New quest unlocked</span>
      </div>
    </div>
  );
}
