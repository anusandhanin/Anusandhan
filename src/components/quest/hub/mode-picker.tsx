/**
 * Raman Quest — Mode Picker.
 *
 * Surfaces the composer recipes as one-click quest modes. Delegates
 * generation to the parent via `onSelect(mode)`.
 */
import { QUEST_MODES, type QuestMode } from "@/lib/quest/composer";
import { SectionHeader } from "@/components/system";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MOTION } from "@/lib/motion-tokens";
import { Sparkles } from "lucide-react";

type Props = {
  onSelect: (mode: QuestMode) => void;
  disabled?: boolean;
  activeMode?: QuestMode | null;
};

export function ModePicker({ onSelect, disabled, activeMode }: Props) {
  return (
    <section aria-label="Choose a quest mode" className="space-y-3">
      <SectionHeader
        as="h2"
        eyebrow={<span className="inline-flex items-center gap-1"><Sparkles className="size-3.5" aria-hidden /> Choose your mode</span>}
        title="How do you want to learn today?"
        subtitle="Pick a strategy — Raman composes the quest to match."
      />
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {QUEST_MODES.map((m) => {
          const active = activeMode === m.mode;
          return (
            <li key={m.mode}>
              <Button
                type="button"
                variant="outline"
                disabled={disabled}
                onClick={() => onSelect(m.mode)}
                aria-label={m.label}
                aria-pressed={active}
                className={cn(
                  "w-full h-auto py-3 justify-start text-left",
                  MOTION.fast,
                  active && "border-primary/60 bg-primary/5",
                )}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{m.label}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {m.blurb} · ~{m.minutes} min
                  </p>
                </div>
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
