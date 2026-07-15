/**
 * Raman Quest — Living Progress.
 *
 * Replaces bare percentages with theme-mapped labels ("Artifacts
 * Recovered · 7/12"). Pure presentation.
 */
import type { QuestTheme } from "@/lib/quest/themes";
import { cn } from "@/lib/utils";
import { MOTION } from "@/lib/motion-tokens";

const LABELS: Record<string, string> = {
  biology:     "Cells Repaired",
  physics:     "Systems Activated",
  chemistry:   "Reactions Balanced",
  history:     "Artifacts Recovered",
  geography:   "Regions Charted",
  mathematics: "Proofs Unlocked",
  programming: "Modules Booted",
  default:     "Concepts Restored",
};

type Props = {
  theme: QuestTheme;
  total: number;
  completed: number;
};

export function LivingProgress({ theme, total, completed }: Props) {
  const label = LABELS[theme.id] ?? LABELS.default;
  const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
  return (
    <div
      className={cn("rounded-2xl border border-border bg-card p-4")}
      aria-label={`${label}: ${completed} of ${total}`}
    >
      <div className="flex items-center justify-between text-xs">
        <p className={cn("font-semibold uppercase tracking-widest", theme.accentClass)}>{label}</p>
        <p className="text-muted-foreground tabular-nums">{completed}/{total}</p>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted/60">
        <div
          className={cn("h-full rounded-full bg-primary transition-all", MOTION.base)}
          style={{ width: `${pct}%` }}
          aria-hidden
        />
      </div>
    </div>
  );
}
