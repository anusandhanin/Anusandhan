/**
 * Raman Quest — Daily Learning Journey Card.
 *
 * Morning warm-up → Afternoon focused mission → Evening memory refresh.
 * Highlights the active slot; clicking calls back with the mode.
 */
import { Sun, CloudSun, Moon } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { deriveDailyJourney, type DailyStep } from "@/lib/quest/daily-journey";
import type { QuestMode } from "@/lib/quest/composer";
import { SectionHeader } from "@/components/system";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MOTION } from "@/lib/motion-tokens";

const ICONS: Record<DailyStep["slot"], LucideIcon> = {
  morning: Sun, afternoon: CloudSun, evening: Moon,
};

type Props = {
  onSelect: (mode: QuestMode) => void;
  disabled?: boolean;
};

export function DailyJourneyCard({ onSelect, disabled }: Props) {
  const steps = deriveDailyJourney();
  return (
    <section
      aria-label="Today's learning journey"
      className={cn("rounded-3xl border border-border bg-card p-5", MOTION.base)}
    >
      <SectionHeader
        as="h2"
        title="Today's learning journey"
        subtitle="A steady rhythm — three short sessions that compound."
        className="mb-4"
      />
      <ol className="grid gap-3 sm:grid-cols-3">
        {steps.map((s) => {
          const Icon = ICONS[s.slot];
          return (
            <li key={s.slot}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onSelect(s.mode)}
                aria-current={s.active ? "step" : undefined}
                aria-label={`${s.label} — ${s.blurb}`}
                className={cn(
                  "w-full text-left rounded-2xl border border-border bg-background p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors",
                  MOTION.fast,
                  s.active && "border-primary/60 bg-primary/5",
                  "hover:bg-accent/40",
                )}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Icon className={cn("size-4", s.active ? "text-primary" : "text-muted-foreground")} aria-hidden />
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{s.slot}</p>
                </div>
                <p className="text-sm font-semibold text-foreground">{s.label}</p>
                <p className="text-xs text-muted-foreground">{s.blurb}</p>
                <p className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">~{s.minutes} min</p>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 flex justify-end">
        <Button size="sm" variant="ghost" onClick={() => onSelect("focused")} disabled={disabled}>
          Skip today's plan
        </Button>
      </div>
    </section>
  );
}
